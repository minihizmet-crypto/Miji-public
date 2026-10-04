import React, { useMemo, useState } from "react";
import {
  Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const API = "https://miniai-eta.vercel.app/api";
const C = {
  bg:"#10100f", card:"#1a1a18", card2:"#23231f", drawer:"#171715",
  border:"#32322e", text:"#f5f4ef", muted:"#9b9a92", accent:"#e6a269",
  blue:"#5f8dff", redSoft:"#391b1b", red:"#d65252", pill:"#292925", white:"#fff"
};

type Page = "chat"|"chats"|"projects"|"artifacts"|"settings"|"code"|"incognito";
type Model = {id:string; label:string; hint:string; badge?:string};

const MODELS: Model[] = [
  {id:"fast",label:"Sonnet 5.5",hint:"Most efficient for everyday tasks"},
  {id:"joy",label:"Fable 5.1",hint:"For your toughest challenges",badge:"Pro / Max"},
  {id:"pro",label:"Opus 5.5",hint:"For complex work and everyday tasks",badge:"Pro"},
  {id:"prexzy-gemini",label:"Haiku 4.5",hint:"Fastest for quick answers"}
];
const MORE = [
  ["joy","Fable 5","Pro"],["pro","Opus 5","Pro"],
  ["nv:deepseek-ai/deepseek-v4-pro-0813","Opus 4.8","Pro"],
  ["nv:deepseek-ai/deepseek-v4-flash-0731","Opus 4.7","Pro"],
  ["kimi-k3","Opus 4.6","Pro"],["minimax-m3","Opus 3",""],
  ["qwen-3.8-27b","Sonnet 5",""],["deepseek-v4-flash","Sonnet 4.6",""]
] as const;
const RECENTS = [
  ["Kullanım limitine ulaştı","Just now"],
  ["Build and deploy","12 dakika önce"],
  ["Kanka bune","30 dakika önce"],
  ["Web sitesi yapabilme yeteneği","7 saat önce"]
];

function I({name,size=20,color=C.text}:{name:keyof typeof Ionicons.glyphMap;size?:number;color?:string}) {
  return <Ionicons name={name} size={size} color={color}/>;
}
function IconButton({name,label,onPress}:{name:keyof typeof Ionicons.glyphMap;label:string;onPress:()=>void}) {
  return <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={10} style={s.iconBtn}><I name={name}/></Pressable>;
}
function Header({title,onMenu,onSettings}:{title:string;onMenu:()=>void;onSettings?:()=>void}) {
  return <View style={s.header}>
    <IconButton name="menu-outline" label="Menü" onPress={onMenu}/>
    <Text style={s.headerTitle}>{title}</Text>
    {onSettings ? <IconButton name="settings-outline" label="Ayarlar" onPress={onSettings}/> : <View style={s.iconBtn}/>}
  </View>;
}

export default function App() {
  const insets = useSafeAreaInsets();
  const [page,setPage] = useState<Page>("chat");
  const [drawer,setDrawer] = useState(false);
  const [text,setText] = useState("");
  const [busy,setBusy] = useState(false);
  const [model,setModel] = useState("fast");
  const [effort,setEffort] = useState("Low");
  const [picker,setPicker] = useState(false);
  const [more,setMore] = useState(false);
  const [effortSheet,setEffortSheet] = useState(false);
  const [limitVisible,setLimitVisible] = useState(true);
  const [attached,setAttached] = useState<{uri:string;base64:string;mime:string}|null>(null);
  const [messages,setMessages] = useState<any[]>([
    {id:"w",role:"assistant",content:"Merhaba 👋 Ben Mini. Sana kod, araştırma, görsel ve fikir işlerinde yardımcı olabilirim."}
  ]);
  const current = useMemo(()=>MODELS.find(x=>x.id===model)?.label || "Sonnet 5.5",[model]);
  const bottom = Math.max(insets.bottom,10);

  const nav = (p:Page) => { setPage(p); setDrawer(false); };

  const pickImage = async () => {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) { Alert.alert("İzin gerekli","Görsel seçmek için galeri izni gerekiyor."); return; }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:["images"], allowsEditing:false, base64:true, quality:.72, exif:false
    });
    if (!r.canceled && r.assets[0]?.base64 && r.assets[0]?.uri) {
      const a = r.assets[0];
      setAttached({uri:a.uri,base64:a.base64,mime:a.mimeType || "image/jpeg"});
    }
  };

  const roboflow = async (dataUrl:string) => {
    try {
      const r = await fetch(API + "/vision-detect",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({image:dataUrl,confidence:40})
      });
      if (!r.ok) return null;
      const d = await r.json();
      return Array.isArray(d.predictions) ? d.predictions : null;
    } catch { return null; }
  };

  const send = async () => {
    if (busy || (!text.trim() && !attached)) return;
    const q = text.trim();
    const a = attached;
    const dataUrl = a ? ("data:" + a.mime + ";base64," + a.base64) : null;
    const local:any = {id:String(Date.now()),role:"user",content:q || "Görsel gönderildi.",image:a?.uri};
    setMessages(prev=>[...prev,local]);
    setText(""); setAttached(null); setBusy(true);
    try {
      let detected:any[]|null = null;
      if (dataUrl) detected = await roboflow(dataUrl);
      const mm:any[] = messages.concat([{
        role:"user",
        content:dataUrl
          ? [{type:"text",text:q || "Bu görseli analiz et."},{type:"image_url",image_url:{url:dataUrl}}]
          : q
      }]);
      const r = await fetch(API + "/chat",{
        method:"POST",
        headers:{"Content-Type":"application/json","x-user-id":"mini-native-android"},
        body:JSON.stringify({model:dataUrl ? "vision" : model,effort,messages:mm})
      });
      const d = await r.json().catch(()=>({}));
      let answer = typeof d.text==="string" && d.text.trim() ? d.text.trim() : "Şu anda yanıt alınamadı. Lütfen tekrar deneyin.";
      if (detected?.length) {
        const list = detected.slice(0,8).map((x:any)=>
          (x.class || "nesne") + " (" + Math.round(Number(x.confidence || 0)) + "%)"
        ).join(", ");
        answer += "\n\nRoboflow algılama: " + list + ".";
      }
      setMessages(prev=>[...prev,{id:String(Date.now())+"a",role:"assistant",content:answer}]);
    } catch {
      setMessages(prev=>[...prev,{id:String(Date.now())+"e",role:"assistant",content:"Bağlantı kurulamadı. Sunucu/API durumunu kontrol et."}]);
    } finally { setBusy(false); }
  };

  const chat = <View style={s.flex}>
    <Header title={page==="incognito" ? "Incognito chat" : "Mini"} onMenu={()=>setDrawer(true)} onSettings={()=>nav("settings")}/>
    {page!=="incognito" && limitVisible ? <View style={s.limitBox}><View style={s.limitIcon}><I name="warning-outline" size={18} color="#fff"/></View><View style={s.flex}><Text style={s.limitTitle}>Limit reached</Text><Text style={s.limitSub}>Exit voice mode and try again later</Text></View><Pressable style={s.upgradeBtn}><Text style={s.upgradeTxt}>Upgrade</Text></Pressable><Pressable onPress={()=>setLimitVisible(false)} hitSlop={8}><I name="close" size={20} color="#fff"/></Pressable></View> : null}
    {page==="incognito" ? <View style={s.incognitoTop}>
      <I name="eye-off-outline" size={22} color={C.muted}/>
      <Text style={s.incognitoText}>Incognito chats stay out of your history and search, and aren't used to train Mini. Learn more</Text>
    </View> : null}
    {page==="incognito" && <View style={s.limitBox}><View style={s.limitIcon}><I name="warning-outline" size={18} color="#fff"/></View><View style={s.flex}><Text style={s.limitTitle}>Limit reached</Text><Text style={s.limitSub}>Reset at 05:20</Text></View><Pressable style={s.upgradeBtn}><Text style={s.upgradeTxt}>Upgrade</Text></Pressable><I name="close" size={20} color="#fff"/></View>}
    <ScrollView style={s.flex} contentContainerStyle={{padding:18,paddingBottom:18}}>
      {messages.map((m:any,i:number)=><View key={m.id} style={{marginBottom:18}}>
        {m.role==="user" ? <View style={s.userRow}><View style={s.userBubble}>
          {m.image ? <Image source={{uri:m.image}} style={s.sentImage}/> : null}
          <Text style={s.userText}>{m.content}</Text>
        </View></View> : <View style={s.assistantRow}>
          <View style={s.miniMark}><Text style={s.miniMarkText}>M</Text></View>
          <View style={s.flex}><Text selectable style={s.assistantText}>{m.content}</Text>
            {i>0 ? <Pressable onPress={()=>Clipboard.setStringAsync(m.content)} style={{marginTop:8}}><I name="copy-outline" size={17} color={C.muted}/></Pressable> : null}
          </View>
        </View>}
      </View>)}
      {busy ? <View style={s.assistantRow}><View style={s.miniMark}><Text style={s.miniMarkText}>M</Text></View><Text style={s.thinking}>Düşünüyor…</Text></View> : null}
    </ScrollView>
    <Composer text={text} setText={setText} attached={attached} onPick={pickImage} onRemove={()=>setAttached(null)} model={current} onModels={()=>setPicker(true)} busy={busy} onSend={send} bottom={bottom}/>
  </View>;

  let content:any = chat;
  if (page==="chats") content = <Chats onMenu={()=>setDrawer(true)} onOpen={()=>nav("chat")} bottom={bottom}/>;
  if (page==="projects") content = <Library title="Projects" placeholder="Search projects" icon="folder-open-outline" empty="Create a project to organize chats with Mini around a topic or set of documents." onMenu={()=>setDrawer(true)} floating="+ New project" onFloat={()=>Alert.alert("Yeni proje","Proje oluşturma ekranı hazır.")} bottom={bottom}/>;
  if (page==="artifacts") content = <Library title="Artifacts" placeholder="Search artifacts" icon="cube-outline" empty="Artifacts you've had with Mini will show up here." onMenu={()=>setDrawer(true)} bottom={bottom}/>;
  if (page==="settings") content = <Settings onMenu={()=>setDrawer(true)}/>;
  if (page==="code") content = <Code onMenu={()=>setDrawer(true)} onReturn={()=>nav("chat")}/>;

  return <SafeAreaView style={s.safe} edges={["top","bottom"]}>
    {content}
    <Drawer open={drawer} close={()=>setDrawer(false)} nav={nav} newChat={()=>{setMessages([]);nav("chat")}} incognito={()=>nav("incognito")}/>
    <Modal visible={picker} transparent animationType="slide" onRequestClose={()=>setPicker(false)}>
      <View style={s.modalRoot}><Pressable style={s.modalBack} onPress={()=>setPicker(false)}/><View style={s.sheet}>
        <Text style={s.sheetTitle}>Select model</Text>
        {MODELS.map(m=><Pressable key={m.id} style={s.modelRow} onPress={()=>{setModel(m.id);setPicker(false)}}>
          <View style={s.flex}><View style={s.modelTitleRow}><Text style={s.modelName}>{m.label}</Text>{m.badge?<Text style={s.proTag}>{m.badge}</Text>:null}</View><Text style={s.modelHint}>{m.hint}</Text></View>
          {m.id===model?<I name="checkmark-circle" size={22} color={C.blue}/>:null}
        </Pressable>)}
        <Pressable style={s.settingPick} onPress={()=>setEffortSheet(true)}><Text style={s.modelName}>Effort</Text><Text style={s.settingValue}>{effort}</Text><I name="chevron-forward" size={17} color={C.muted}/></Pressable>
        <Pressable style={s.settingPick} onPress={()=>setMore(true)}><Text style={s.modelName}>More models</Text><I name="chevron-forward" size={17} color={C.muted}/></Pressable>
      </View></View>
    </Modal>
    <Modal visible={more} transparent animationType="slide" onRequestClose={()=>setMore(false)}>
      <View style={s.modalRoot}><Pressable style={s.modalBack} onPress={()=>setMore(false)}/><View style={s.sheet}>
        <View style={s.sheetHeader}><IconButton name="chevron-back" label="Geri" onPress={()=>setMore(false)}/><Text style={s.sheetTitle}>More models</Text><View style={s.iconBtn}/></View>
        {MORE.map(x=><Pressable key={x[0]} style={s.modelRow} onPress={()=>{setModel(x[0]);setMore(false);setPicker(false)}}>
          <View style={s.flex}><Text style={s.modelName}>{x[1]}</Text></View>{model===x[0]?<I name="checkmark-circle" size={22} color={C.blue}/>:null}
        </Pressable>)}
      </View></View>
    </Modal>
    <Modal visible={effortSheet} transparent animationType="slide" onRequestClose={()=>setEffortSheet(false)}>
      <View style={s.modalRoot}><Pressable style={s.modalBack} onPress={()=>setEffortSheet(false)}/><View style={s.sheet}>
        <View style={s.sheetHeader}><IconButton name="chevron-back" label="Geri" onPress={()=>setEffortSheet(false)}/><Text style={s.sheetTitle}>Effort</Text><View style={s.iconBtn}/></View>
        {[["Low",""],["Medium","Recommended"],["High",""],["Extra",""],["Max","5x or more usage"]].map(x=><Pressable key={x[0]} style={s.modelRow} onPress={()=>{setEffort(x[0]);setEffortSheet(false)}}>
          <View style={s.flex}><Text style={s.modelName}>{x[0]}</Text>{x[1]?<Text style={s.modelHint}>{x[1]}</Text>:null}</View>{effort===x[0]?<I name="checkmark-circle" size={22} color={C.blue}/>:null}
        </Pressable>)}
        <Text style={s.effortNote}>Higher effort means more thorough responses, but takes longer and uses your limits faster.</Text>
      </View></View>
    </Modal>
  </SafeAreaView>;
}

function Composer(p:any){
  return <View style={[s.composerWrap,{paddingBottom:p.bottom}]}>
    <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined}>
      <View style={s.composer}>
        {p.attached ? <View style={s.previewRow}><View style={s.previewCard}>
          <Image source={{uri:p.attached.uri}} style={s.previewImg}/>
          <Pressable onPress={p.onRemove} accessibilityLabel="Görseli kaldır" style={s.previewClose}><View style={s.previewCloseBg}><I name="close" size={14}/></View></Pressable>
        </View></View>:null}
        <TextInput value={p.text} onChangeText={p.setText} placeholder="Mini AI'a sor…" placeholderTextColor={C.muted} multiline textAlignVertical="top" style={s.input}/>
        <View style={s.toolbar}>
          <Pressable onPress={p.onPick} style={s.circle} accessibilityLabel="Görsel ekle"><I name="add" size={23}/></Pressable>
          <Pressable onPress={p.onModels} style={s.modelPill} accessibilityLabel="Model seç"><Text style={s.pillText}>{p.model}</Text><I name="chevron-down" size={14} color={C.muted}/></Pressable>
          <View style={s.flex}/>
          <Pressable style={s.circle} accessibilityLabel="Sesle yaz"><I name="mic-outline" size={20}/></Pressable>
          <Pressable onPress={p.onSend} style={[s.send,{opacity:p.busy||p.text.trim()||p.attached?1:.35}]}><I name={p.busy?"stop":"arrow-up"} size={p.busy?17:20} color="#111"/></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  </View>;
}

function Drawer(p:any){
  if(!p.open) return null;
  return <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    <Pressable style={s.drawerBack} onPress={p.close}/>
    <View style={s.drawer}>
      <View style={s.drawerHeader}><View style={s.drawerLogo}><Text style={s.drawerLogoText}>M</Text></View><Text style={s.drawerTitle}>Mini</Text></View>
      <Pressable style={s.drawerNew} onPress={p.newChat}><I name="add-circle-outline" size={20}/><Text style={s.drawerNewText}>New chat</Text></Pressable>
      {[["Chats","chatbubble-ellipses-outline","chats"],["Projects","folder-outline","projects"],["Code","code-slash-outline","code"],["Artifacts","cube-outline","artifacts"]].map((x:any)=>
        <Pressable key={x[0]} style={s.drawerNav} onPress={()=>p.nav(x[2])}><I name={x[1]} size={19} color={C.muted}/><Text style={s.drawerNavText}>{x[0]}</Text></Pressable>
      )}
      <Text style={s.recents}>Recents</Text>
      <ScrollView style={s.flex}>{RECENTS.map(x=><Pressable key={x[0]} style={s.recent} onPress={()=>p.nav("chat")}><View style={s.dot}/><View style={s.flex}><Text numberOfLines={1} style={s.recentText}>{x[0]}</Text><Text style={s.recentTime}>{x[1]}</Text></View></Pressable>)}
        <Pressable style={s.drawerNav} onPress={p.incognito}><I name="eye-off-outline" size={19} color={C.muted}/><Text style={s.drawerNavText}>Incognito chat</Text></Pressable>
      </ScrollView>
      <View style={s.drawerFooter}><Pressable style={s.profile} onPress={()=>p.nav("settings")}><View style={s.avatar}><Text style={s.avatarText}>M</Text></View><View style={s.flex}><Text style={s.profileName}>M</Text><Text style={s.profilePlan}>Free</Text></View><I name="settings-outline" size={20} color={C.muted}/></Pressable><View style={s.voice}><I name="pulse-outline" size={23} color={C.accent}/></View></View>
    </View>
  </View>;
}

function Chats(p:any){
  return <View style={s.flex}><Header title="Chats" onMenu={p.onMenu}/><View style={s.search}><I name="search-outline" size={18} color={C.muted}/><TextInput placeholder="Search" placeholderTextColor={C.muted} style={s.searchInput}/></View><ScrollView style={s.flex} contentContainerStyle={{padding:10}}>{RECENTS.map(x=><Pressable key={x[0]} style={s.chatItem} onPress={p.onOpen}><View style={s.chatIcon}><I name="chatbubble-ellipses-outline" size={18} color={C.muted}/></View><View style={s.flex}><Text style={s.chatTitle}>{x[0]}</Text><Text style={s.chatTime}>{x[1]}</Text></View></Pressable>)}</ScrollView><Float title="+ New chat" onPress={p.onOpen} bottom={p.bottom}/></View>;
}
function Library(p:any){
  return <View style={s.flex}><Header title={p.title} onMenu={p.onMenu}/><View style={s.search}><I name="search-outline" size={18} color={C.muted}/><TextInput placeholder={p.placeholder} placeholderTextColor={C.muted} style={s.searchInput}/></View><View style={s.flex}><View style={s.empty}><View style={s.emptyIcon}><I name={p.icon} size={29} color={C.muted}/></View><Text style={s.emptyText}>{p.empty}</Text></View></View>{p.floating?<Float title={p.floating} onPress={p.onFloat} bottom={p.bottom}/>:null}</View>;
}
function Float(p:any){return <Pressable style={[s.float,{bottom:p.bottom+14}]} onPress={p.onPress}><Text style={s.floatText}>{p.title}</Text></Pressable>}
function Settings(p:any){
  const rows:any[]=[
    ["Profile","person-outline",""],["Billing","card-outline",""],["Capabilities","sparkles-outline","5 enabled"],
    ["Connectors","git-network-outline","1 connected"],["Permissions","key-outline",""],["Color mode","moon-outline","Dark"],
    ["Font style","text-outline","System"],["Voice","mic-outline",""],["Haptic feedback","phone-portrait-outline","On"],
    ["Notifications","notifications-outline",""],["Time & focus","time-outline",""],["Privacy","lock-closed-outline",""],["Sharing","share-social-outline",""]
  ];
  return <View style={s.flex}><Header title="Settings" onMenu={p.onMenu}/><ScrollView contentContainerStyle={{padding:15,paddingBottom:30}}>
    <View style={s.account}><View style={s.bigAvatar}><Text style={s.avatarText}>M</Text></View><View style={s.flex}><Text style={s.email}>ahmetkrals710@gmail.com</Text><Text style={s.mutedSmall}>Mini account</Text></View><Text style={s.free}>Free</Text></View>
    <View style={s.upgradeCard}><View style={s.flex}><Text style={s.settingTitle}>Want more Mini?</Text><Text style={s.settingSub}>Upgrade for more usage and capabilities.</Text></View><Pressable style={s.upgradeBlack}><Text style={s.upgradeBlackText}>Upgrade</Text></Pressable></View>
    {rows.map(r=><Pressable key={r[0]} style={s.settingRow}><View style={s.settingIcon}><I name={r[1]} size={18} color={C.muted}/></View><Text style={s.settingLabel}>{r[0]}</Text><Text style={s.settingValue}>{r[2]}</Text><I name="chevron-forward" size={16} color={C.muted}/></Pressable>)}
    <Pressable style={s.logout}><I name="log-out-outline" size={19} color={C.red}/><Text style={s.logoutText}>Log out</Text></Pressable>
  </ScrollView></View>;
}
function Code(p:any){
  return <View style={s.flex}><Header title="Code" onMenu={p.onMenu}/><ScrollView contentContainerStyle={{padding:15,paddingBottom:30}}>
    <View style={s.codeUser}><Text style={s.userText}>Make Clawd dance</Text></View>
    <Text style={[s.assistantText,{marginBottom:12}]}>I'll add a dance animation to Clawd! First I'll find the mascot component and update its CSS.</Text>
    {[[ "Grep","claw | crab | mascot"],["Read","/src/components/ClawdCharacter.tsx"],["Edit","/src/components/Clawd.css"]].map(x=><View style={s.tool} key={x[0]}><View style={s.toolIcon}><I name="terminal-outline" size={14}/></View><View style={s.flex}><Text style={s.toolAction}>{x[0]}</Text><Text style={s.toolPath}>{x[1]}</Text></View><I name="checkmark-circle" size={18} color={C.accent}/></View>)}
    <View style={s.codeBlock}><Text style={s.codeText}>{"@keyframes clawd-dance {\n  0%, 100% { transform: rotate(0deg) translateY(0); }\n  25% { transform: rotate(-10deg) translateY(-5px); }\n  50% { transform: rotate(10deg) translateY(0); }\n  75% { transform: rotate(-6deg) translateY(-3px); }\n}\n\n.clawd {\n  animation: clawd-dance 900ms ease-in-out infinite;\n}"}</Text></View>
    <View style={s.codePromo}><Text style={s.settingTitle}>Upgrade for Mini Code</Text><Text style={s.settingSub}>Give Mini access to coding tools, file editing and agent workflows.</Text><View style={{flexDirection:"row",gap:8,marginTop:12}}><Pressable style={s.upgradeBlack}><Text style={s.upgradeBlackText}>Upgrade</Text></Pressable><Pressable style={s.outline}><Text style={s.outlineText}>Return to chat</Text></Pressable></View></View>
  </ScrollView></View>;
}

const s = StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},flex:{flex:1},
 header:{height:58,flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:9},
 headerTitle:{color:C.text,fontSize:18,fontWeight:"700"},iconBtn:{width:40,height:40,alignItems:"center",justifyContent:"center"},
 userRow:{alignItems:"flex-end",marginTop:8},userBubble:{backgroundColor:C.pill,borderRadius:20,padding:12,maxWidth:"84%"},
 userText:{color:C.text,fontSize:16,lineHeight:22},sentImage:{width:220,height:150,borderRadius:15,marginBottom:7},
 assistantRow:{flexDirection:"row",gap:10,alignItems:"flex-start"},miniMark:{width:29,height:29,borderRadius:15,backgroundColor:C.accent,alignItems:"center",justifyContent:"center"},
 miniMarkText:{color:"#17130e",fontWeight:"900"},assistantText:{color:C.text,fontSize:17,lineHeight:26},thinking:{color:C.muted,fontSize:15,paddingTop:5},
 composerWrap:{paddingHorizontal:10,paddingTop:4,backgroundColor:C.bg},composer:{backgroundColor:C.card,borderRadius:27,borderWidth:1,borderColor:C.border,padding:8},
 previewRow:{padding:4,paddingBottom:2},previewCard:{width:94,height:78,position:"relative"},previewImg:{width:"100%",height:"100%",borderRadius:15},
 previewClose:{position:"absolute",right:-7,top:-7},previewCloseBg:{width:23,height:23,borderRadius:12,backgroundColor:C.red,alignItems:"center",justifyContent:"center",borderWidth:2,borderColor:C.card},
 input:{color:C.text,fontSize:16,minHeight:53,maxHeight:140,paddingHorizontal:8,paddingTop:13,paddingBottom:9},
 toolbar:{flexDirection:"row",alignItems:"center",gap:8},circle:{width:38,height:38,borderRadius:19,backgroundColor:C.pill,alignItems:"center",justifyContent:"center"},
 modelPill:{height:38,minWidth:116,paddingHorizontal:12,borderRadius:19,backgroundColor:C.pill,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:4},
 pillText:{color:C.text,fontSize:13,fontWeight:"700"},send:{width:42,height:42,borderRadius:21,backgroundColor:C.white,alignItems:"center",justifyContent:"center"},
 search:{marginHorizontal:14,marginBottom:8,height:46,borderRadius:16,backgroundColor:C.card,borderWidth:1,borderColor:C.border,paddingHorizontal:12,flexDirection:"row",alignItems:"center",gap:8},
 searchInput:{flex:1,color:C.text,fontSize:15},chatItem:{flexDirection:"row",alignItems:"center",gap:12,padding:12,borderRadius:14},chatIcon:{width:38,height:38,borderRadius:19,backgroundColor:C.pill,alignItems:"center",justifyContent:"center"},
 chatTitle:{color:C.text,fontSize:15.5},chatTime:{color:C.muted,fontSize:12,marginTop:3},float:{position:"absolute",right:16,backgroundColor:C.white,borderRadius:21,paddingHorizontal:17,paddingVertical:12,elevation:5},floatText:{color:"#111",fontSize:14,fontWeight:"800"},
 empty:{flex:1,alignItems:"center",justifyContent:"center",padding:30},emptyIcon:{width:64,height:64,borderRadius:22,backgroundColor:C.card,alignItems:"center",justifyContent:"center",marginBottom:15},emptyText:{color:C.muted,textAlign:"center",fontSize:15,lineHeight:22,maxWidth:320},
 account:{backgroundColor:C.card,borderRadius:18,borderWidth:1,borderColor:C.border,padding:14,flexDirection:"row",alignItems:"center",gap:11},bigAvatar:{width:44,height:44,borderRadius:22,backgroundColor:C.accent,alignItems:"center",justifyContent:"center"},avatarText:{color:"#17130d",fontWeight:"900"},email:{color:C.text,fontSize:14.5,fontWeight:"700"},mutedSmall:{color:C.muted,fontSize:12,marginTop:2},free:{color:C.muted,backgroundColor:C.pill,paddingHorizontal:9,paddingVertical:5,borderRadius:9,fontSize:12,fontWeight:"700"},
 upgradeCard:{backgroundColor:C.card,borderRadius:18,borderWidth:1,borderColor:C.border,padding:14,flexDirection:"row",gap:12,alignItems:"center",marginTop:12},settingTitle:{color:C.text,fontSize:15.5,fontWeight:"800"},settingSub:{color:C.muted,fontSize:12.5,lineHeight:18,marginTop:3},upgradeBlack:{backgroundColor:C.white,borderRadius:12,paddingHorizontal:13,paddingVertical:9},upgradeBlackText:{color:"#111",fontWeight:"800",fontSize:13},
 settingRow:{minHeight:54,flexDirection:"row",alignItems:"center",gap:9,borderBottomWidth:1,borderBottomColor:C.border},settingIcon:{width:28,alignItems:"center"},settingLabel:{color:C.text,fontSize:15,flex:1},settingValue:{color:C.muted,fontSize:12},logout:{flexDirection:"row",alignItems:"center",gap:9,paddingVertical:19},logoutText:{color:C.red,fontSize:15,fontWeight:"700"},
 drawerBack:{...StyleSheet.absoluteFillObject,backgroundColor:"rgba(0,0,0,.64)"},drawer:{position:"absolute",left:0,top:0,bottom:0,width:330,backgroundColor:C.drawer,paddingTop:17,paddingHorizontal:14,elevation:20},
 drawerHeader:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:9},drawerLogo:{width:34,height:34,borderRadius:17,backgroundColor:C.accent,alignItems:"center",justifyContent:"center"},drawerLogoText:{color:"#17130d",fontWeight:"900"},drawerTitle:{color:C.text,fontSize:18,fontWeight:"800"},
 drawerNew:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:13},drawerNewText:{color:C.text,fontSize:15.5,fontWeight:"700"},drawerNav:{flexDirection:"row",alignItems:"center",gap:11,paddingVertical:11,paddingHorizontal:7},drawerNavText:{color:C.text,fontSize:15},recents:{color:C.muted,fontSize:12.5,fontWeight:"800",marginTop:13,marginBottom:6,paddingHorizontal:7},
 recent:{flexDirection:"row",alignItems:"center",gap:9,paddingVertical:9,paddingHorizontal:7},dot:{width:5,height:5,borderRadius:3,backgroundColor:C.muted},recentText:{color:C.text,fontSize:13.5},recentTime:{color:C.muted,fontSize:11,marginTop:2},drawerFooter:{borderTopWidth:1,borderTopColor:C.border,paddingTop:9},profile:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:8},avatar:{width:38,height:38,borderRadius:19,backgroundColor:C.accent,alignItems:"center",justifyContent:"center"},profileName:{color:C.text,fontSize:14,fontWeight:"800"},profilePlan:{color:C.muted,fontSize:11,marginTop:2},voice:{alignItems:"flex-end",paddingVertical:5},
 modalRoot:{flex:1,justifyContent:"flex-end"},modalBack:{...StyleSheet.absoluteFillObject,backgroundColor:"rgba(0,0,0,.72)"},sheet:{backgroundColor:C.card,borderTopLeftRadius:26,borderTopRightRadius:26,padding:16,paddingBottom:28,maxHeight:"88%"},sheetTitle:{color:C.text,fontSize:18,fontWeight:"800",marginBottom:9},sheetHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 modelRow:{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:13,borderBottomWidth:1,borderBottomColor:C.border},modelTitleRow:{flexDirection:"row",alignItems:"center",gap:7},modelName:{color:C.text,fontSize:15,fontWeight:"700"},modelHint:{color:C.muted,fontSize:12.5,lineHeight:17,marginTop:3},proTag:{color:C.accent,backgroundColor:"#2a211a",paddingHorizontal:7,paddingVertical:3,borderRadius:7,fontSize:10,fontWeight:"900"},
 settingPick:{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:15,borderBottomWidth:1,borderBottomColor:C.border},effortNote:{color:C.muted,fontSize:12.5,lineHeight:18,marginTop:14},settingValue:{color:C.muted,fontSize:13},
 incognitoTop:{paddingHorizontal:18,paddingBottom:8,flexDirection:"row",alignItems:"center",gap:8},incognitoText:{color:C.muted,fontSize:12.5,lineHeight:18,flex:1},limitBox:{margin:0,backgroundColor:C.redSoft,borderWidth:1,borderColor:"#633232",padding:12,flexDirection:"row",alignItems:"center",gap:10},limitIcon:{width:28,height:28,borderRadius:14,backgroundColor:C.red,alignItems:"center",justifyContent:"center"},limitTitle:{color:"#fff",fontSize:15,fontWeight:"800"},limitSub:{color:"#e4b1b1",fontSize:12,marginTop:2},upgradeBtn:{backgroundColor:C.white,borderRadius:10,paddingHorizontal:11,paddingVertical:8},upgradeTxt:{color:"#111",fontWeight:"800",fontSize:12},
 codeUser:{alignSelf:"flex-end",backgroundColor:C.pill,borderRadius:19,paddingHorizontal:14,paddingVertical:10,marginBottom:15,maxWidth:"84%"},tool:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:C.card,borderWidth:1,borderColor:C.border,borderRadius:13,padding:12,marginTop:8},toolIcon:{width:28,height:28,borderRadius:14,backgroundColor:C.pill,alignItems:"center",justifyContent:"center"},toolAction:{color:C.text,fontSize:13.5,fontWeight:"800"},toolPath:{color:C.muted,fontSize:12,marginTop:2},codeBlock:{marginTop:14,backgroundColor:"#0b0b0a",borderRadius:14,borderWidth:1,borderColor:C.border,padding:14},codeText:{color:"#ddd",fontFamily:Platform.select({android:"monospace",ios:"Menlo"}),fontSize:12.5,lineHeight:19},codePromo:{marginTop:15,padding:15,borderRadius:17,backgroundColor:C.card,borderWidth:1,borderColor:C.border},outline:{borderWidth:1,borderColor:C.border,borderRadius:12,paddingHorizontal:13,paddingVertical:9},outlineText:{color:C.text,fontSize:13,fontWeight:"700"}
});
