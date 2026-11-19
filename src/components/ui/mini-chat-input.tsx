'use client'

import * as React from 'react'
import { useState, useEffect, useRef } from 'react'
import { Lock, Mic, Globe, Paperclip, Plus, ArrowUp, Square, X, ChevronDown, Check, Sparkles, Zap, Brain, Github, ExternalLink, Cpu } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

const PLACEHOLDERS = [
  "Mini'ye sorun",
  'Bir web sitesi oluştur',
  'Bir hikaye yaz',
  'Kodumu düzelt',
  'Bu konuyu araştır'
]

const BEDROCK_MODELS: { key: string; name: string; provider: string; badge?: string; thinking?: boolean }[] = [
  { key: '', name: 'Mini (Varsayılan)', provider: 'Mini', badge: 'Hızlı' },
  { key: 'claude-sonnet-4.6', name: 'Claude Sonnet 4.6', provider: 'Anthropic', badge: 'Popüler', thinking: true },
  { key: 'claude-opus-4.6', name: 'Claude Opus 4.6', provider: 'Anthropic', badge: 'Güçlü', thinking: true },
  { key: 'deepseek-v3.2', name: 'DeepSeek V3.2', provider: 'DeepSeek', thinking: true },
  { key: 'qwen3-235b', name: 'Qwen3 235B', provider: 'Qwen', badge: 'Dev' },
  { key: 'qwen3-32b', name: 'Qwen3 32B', provider: 'Qwen', thinking: true },
  { key: 'qwen3-coder-480b', name: 'Qwen3 Coder 480B', provider: 'Qwen', badge: 'Kod' },
  { key: 'qwen3-coder-30b', name: 'Qwen3 Coder 30B', provider: 'Qwen', badge: 'Kod' },
  { key: 'glm-5', name: 'GLM 5', provider: 'Z.AI', thinking: true },
  { key: 'glm-4.7', name: 'GLM 4.7', provider: 'Z.AI', thinking: true },
  { key: 'kimi-k2.5', name: 'Kimi K2.5', provider: 'Moonshot', thinking: true },
  { key: 'nova-pro', name: 'Nova Pro', provider: 'Amazon' },
  { key: 'nova-2-lite', name: 'Nova 2 Lite', provider: 'Amazon', thinking: true },
  { key: 'devstral-2', name: 'Devstral 2 123B', provider: 'Mistral', badge: 'Kod' },
]

const AIChatInput = ({
  onSend,
  onAttach,
  onVoice,
  onThinkChange,
  onDeepSearchChange,
  variant = 'center',
  attachments = [],
  onRemoveAttachment,
  onFileDrop,
  isBusy = false,
  onStop,
  selectedModel = '',
  onModelChange
}: {
  isBusy?: boolean
  onStop?: () => void
  onSend?: (value: string, options: { think: boolean; deepSearch: boolean; mode: 'auto' | 'fast' | 'think' }) => void
  onAttach?: () => void
  onVoice?: () => void
  onRemoveAttachment?: (index: number) => void
  onThinkChange?: (active: boolean) => void
  onDeepSearchChange?: (active: boolean) => void
  variant?: 'center' | 'bottom'
  attachments?: { kind: 'image' | 'file'; name: string; data: string }[]
  onFileDrop?: (files: File[]) => void
  selectedModel?: string
  onModelChange?: (model: string) => void
}) => {
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [showPlaceholder, setShowPlaceholder] = useState(true)
  const [isActive, setIsActive] = useState(false)
  const [thinkActive, setThinkActive] = useState(false)
  const [modeMenuOpen, setModeMenuOpen] = useState(false)
  const [mode, setMode] = useState<'auto' | 'fast' | 'think'>('auto')
  const modeRef = useRef<HTMLDivElement>(null)
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const modelRef = useRef<HTMLDivElement>(null)
  const [deepSearchActive, setDeepSearchActive] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [announcementVisible, setAnnouncementVisible] = useState(() => {
    try {
      return localStorage.getItem('mini_gemini_dark_founder_notice_dismissed') !== '1'
    } catch {
      return true
    }
  })
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isActive || inputValue) return

    const interval = setInterval(() => {
      setShowPlaceholder(false)
      setTimeout(() => {
        setPlaceholderIndex(prev => (prev + 1) % PLACEHOLDERS.length)
        setShowPlaceholder(true)
      }, 400)
    }, 3000)

    return () => clearInterval(interval)
  }, [isActive, inputValue])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        if (!inputValue) setIsActive(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [inputValue])

  useEffect(() => {
    if (!modeMenuOpen) return
    const close = (e: MouseEvent) => {
      if (modeRef.current && !modeRef.current.contains(e.target as Node)) setModeMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [modeMenuOpen])

  useEffect(() => {
    if (!modelMenuOpen) return
    const close = (e: MouseEvent) => {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) setModelMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [modelMenuOpen])

  const chooseMode = (m: 'auto' | 'fast' | 'think') => {
    setMode(m)
    const next = m === 'think'
    setThinkActive(next)
    onThinkChange?.(next)
    setModeMenuOpen(false)
  }

  const toggleDeepSearch = () => {
    setDeepSearchActive(a => {
      const next = !a
      onDeepSearchChange?.(next)
      return next
    })
    setModeMenuOpen(false)
  }

  const modeLabel = mode === 'think' ? 'Mini Düşünen' : mode === 'fast' ? 'Mini Hızlı' : 'Mini Otomatik'

  const handleActivate = () => setIsActive(true)

  const placeholderContainerVariants = {
    initial: {},
    animate: { transition: { staggerChildren: 0.025 } },
    exit: { transition: { staggerChildren: 0.015, staggerDirection: -1 } }
  }

  const letterVariants = {
    initial: { opacity: 0, filter: 'blur(12px)', y: 10 },
    animate: {
      opacity: 1,
      filter: 'blur(0px)',
      y: 0,
      transition: {
        opacity: { duration: 0.25 },
        filter: { duration: 0.4 },
        y: { type: 'spring' as const, stiffness: 80, damping: 20 }
      }
    },
    exit: {
      opacity: 0,
      filter: 'blur(12px)',
      y: -10,
      transition: {
        opacity: { duration: 0.2 },
        filter: { duration: 0.3 },
        y: { type: 'spring' as const, stiffness: 80, damping: 20 }
      }
    }
  }

  const submit = () => {
    if (!inputValue.trim()) return
    onSend?.(inputValue.trim(), { think: thinkActive, deepSearch: deepSearchActive, mode })
    setInputValue('')
    setIsActive(false)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer?.files || [])
    if (files.length > 0) {
      setIsActive(true)
      onFileDrop?.(files)
    }
  }

  const isBottom = variant === 'bottom'
  const hasText = inputValue.trim().length > 0

  const modePill = (
    <div className="relative max-sm:mr-auto" ref={modeRef}>
      <button
        type="button"
        onClick={e => {
          e.stopPropagation()
          setModeMenuOpen(o => !o)
        }}
        className="flex h-9 items-center gap-1 rounded-full bg-stone-100 px-3.5 text-[14px] font-medium text-stone-700 transition hover:bg-stone-200 dark:bg-[#2b2c2f] dark:text-[#e8eaed] dark:hover:bg-[#35363a]"
        title="Mod seç"
        aria-haspopup="menu"
        aria-expanded={modeMenuOpen}
      >
        <span className="whitespace-nowrap">{modeLabel}</span>
        <ChevronDown size={16} className={`transition ${modeMenuOpen ? 'rotate-180' : ''}`} />
      </button>
      {modeMenuOpen && (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-50 mb-2 max-h-[60vh] w-72 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-1.5 text-stone-800 shadow-xl dark:border-[#3a3b3f] dark:bg-[#2b2c2f] dark:text-[#e8eaed]"
          onClick={e => e.stopPropagation()}
        >
          {([
            { id: 'auto', icon: <Sparkles size={18} />, title: 'Mini Otomatik', desc: 'Günlük işler için dengeli yanıt' },
            { id: 'fast', icon: <Zap size={18} />, title: 'Mini Hızlı', desc: 'Kısa ve hızlı cevaplar' },
            { id: 'think', icon: <Brain size={18} />, title: 'Mini Düşünen', desc: 'Zor sorularda derin düşünür' }
          ] as const).map(item => (
            <button
              key={item.id}
              type="button"
              role="menuitemradio"
              aria-checked={mode === item.id}
              onClick={() => chooseMode(item.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-100 dark:hover:bg-[#35363a]"
            >
              <span className="text-stone-500 dark:text-[#bdc1c6]">{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium">{item.title}</span>
                <span className="block text-[12px] text-stone-500 dark:text-[#9aa0a6]">{item.desc}</span>
              </span>
              {mode === item.id && <Check size={18} className="text-blue-500" />}
            </button>
          ))}
          <div
            role="menuitem"
            aria-disabled="true"
            title="Joy 5.1 30 Kasım'da duyurulacak"
            className="flex w-full cursor-not-allowed select-none items-center gap-3 rounded-xl px-3 py-2.5 text-left opacity-60"
          >
            <span className="text-stone-500 dark:text-[#bdc1c6]"><Lock size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium">Joy 5.1</span>
              <span className="block text-[12px] text-stone-500 dark:text-[#9aa0a6]">30 Kasım'da duyurulacak</span>
            </span>
          </div>
          <div className="my-1 h-px bg-stone-200 dark:bg-[#3a3b3f]" />
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={deepSearchActive}
            onClick={toggleDeepSearch}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-100 dark:hover:bg-[#35363a]"
          >
            <span className="text-stone-500 dark:text-[#bdc1c6]"><Globe size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium">Derin arama</span>
              <span className="block text-[12px] text-stone-500 dark:text-[#9aa0a6]">Web'de araştırıp kaynaklarla yanıtla</span>
            </span>
            {deepSearchActive && <Check size={18} className="text-blue-500" />}
          </button>
        </div>
      )}
    </div>
  )

  const plusBtn = (
    <button
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
      title="Dosya ekle"
      type="button"
      tabIndex={-1}
      onClick={e => {
        e.stopPropagation()
        onAttach?.()
      }}
    >
      <Plus size={22} strokeWidth={1.6} />
    </button>
  )

  const micBtn = (
    <button
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
      title="Sesli giriş"
      type="button"
      tabIndex={-1}
      onClick={e => {
        e.stopPropagation()
        onVoice?.()
      }}
    >
      <Mic size={20} />
    </button>
  )

  const sendBtn = isBusy && onStop ? (
    <button
      onClick={onStop}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-900 text-white transition hover:opacity-90 dark:bg-white dark:text-stone-900"
      title="Durdur"
      aria-label="Durdur"
      type="button"
      tabIndex={-1}
    >
      <Square size={15} fill="currentColor" />
    </button>
  ) : (
    <button
      onClick={submit}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4f7cff] to-[#7a5cf5] text-white transition hover:opacity-90"
      title="Gönder"
      type="button"
      tabIndex={-1}
    >
      <ArrowUp size={18} strokeWidth={2.4} />
    </button>
  )

  const currentModelName = BEDROCK_MODELS.find(m => m.key === selectedModel)?.name || 'Mini'
  const grouped = BEDROCK_MODELS.reduce<Record<string, typeof BEDROCK_MODELS>>((acc, m) => {
    const g = m.provider; (acc[g] ??= []).push(m); return acc
  }, {})

  const modelPill = (
    <div className="relative" ref={modelRef}>
      <button
        type="button"
        onClick={e => {
          e.stopPropagation()
          setModelMenuOpen(o => !o)
          setModeMenuOpen(false)
        }}
        className="flex h-9 items-center gap-1 rounded-full bg-stone-100 px-3 text-[13px] font-medium text-stone-700 transition hover:bg-stone-200 dark:bg-[#2b2c2f] dark:text-[#e8eaed] dark:hover:bg-[#35363a]"
        title="Model seç"
        aria-haspopup="menu"
        aria-expanded={modelMenuOpen}
      >
        <Cpu size={14} className="opacity-60" />
        <span className="max-w-[80px] truncate whitespace-nowrap sm:max-w-[100px]">{currentModelName}</span>
        <ChevronDown size={14} className={`transition ${modelMenuOpen ? 'rotate-180' : ''}`} />
      </button>
      {modelMenuOpen && (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-50 mb-2 max-h-[55vh] w-72 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-1.5 text-stone-800 shadow-xl dark:border-[#3a3b3f] dark:bg-[#2b2c2f] dark:text-[#e8eaed]"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#9aa0a6]">Model Seç</div>
          {Object.entries(grouped).map(([provider, models]) => (
            <div key={provider}>
              <div className="mt-1 px-3 py-1 text-[11px] font-medium text-stone-400 dark:text-[#80868b]">{provider}</div>
              {models.map(m => (
                <button
                  key={m.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selectedModel === m.key}
                  onClick={() => { onModelChange?.(m.key); setModelMenuOpen(false) }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-stone-100 dark:hover:bg-[#35363a]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13px] font-medium">
                      {m.name}
                      {m.badge && <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">{m.badge}</span>}
                      {m.thinking && <span className="rounded-md bg-purple-600/10 px-1.5 py-0.5 text-[10px] font-semibold text-purple-600 dark:bg-purple-500/15 dark:text-purple-300" title="Düşünme modu destekler">🧠</span>}
                    </span>
                  </span>
                  {selectedModel === m.key && <Check size={16} className="shrink-0 text-blue-500" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const deepChip = deepSearchActive ? (
    <button
      type="button"
      onClick={e => {
        e.stopPropagation()
        toggleDeepSearch()
      }}
      className="flex h-9 items-center gap-1.5 rounded-full bg-blue-600/10 px-3 text-[13px] font-medium text-blue-700 outline outline-1 outline-blue-600/50 dark:text-blue-200"
      title="Derin aramayı kapat"
    >
      <Globe size={15} /> Derin arama <X size={13} />
    </button>
  ) : null

  const textInput = (
    <div className="relative min-w-0 flex-1 max-sm:order-first max-sm:basis-full">
      <input
        type="text"
        value={inputValue}
        onChange={e => setInputValue(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
        }}
        placeholder={isBottom ? "Mini'ye sorun" : undefined}
        className="w-full flex-1 appearance-none rounded-md bg-transparent py-2 text-base font-normal !border-0 !outline-none placeholder:text-stone-400 focus:!border-0 focus:!outline-none focus:ring-0 dark:placeholder:text-[#9aa0a6]"
        style={{ position: 'relative', zIndex: 1, border: 'none', outline: 'none', boxShadow: 'none' }}
        onFocus={handleActivate}
      />
      {!isBottom && (
        <div className="pointer-events-none absolute left-0 top-0 flex h-full w-full items-center py-2">
          <AnimatePresence mode="wait">
            {showPlaceholder && !isActive && !inputValue && (
              <motion.span
                key={placeholderIndex}
                className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 select-none text-stone-400 dark:text-[#9aa0a6]"
                style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', zIndex: 0 }}
                variants={placeholderContainerVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {PLACEHOLDERS[placeholderIndex].split('').map((char, i) => (
                  <motion.span key={i} variants={letterVariants} style={{ display: 'inline-block' }}>
                    {char === ' ' ? ' ' : char}
                  </motion.span>
                ))}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )

  const attachmentStrip =
    attachments.length > 0 ? (
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 pb-1 pt-3">
        {attachments.map((attachment, index) => (
          <div key={index} className="relative h-20 w-20 shrink-0 overflow-visible">
            {attachment.kind === 'image' ? (
              <img
                src={attachment.data}
                alt="Yüklenen görsel"
                className="block h-20 w-20 rounded-2xl border border-stone-200 bg-stone-100 object-cover dark:border-stone-700 dark:bg-stone-950"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-950">
                <Paperclip size={22} />
              </div>
            )}
            <button
              type="button"
              aria-label="Fotoğrafı kaldır"
              title="Kaldır"
              onClick={e => {
                e.stopPropagation()
                onRemoveAttachment?.(index)
              }}
              className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-red-500 text-white shadow-md transition hover:bg-red-600 dark:border-stone-900"
            >
              <X size={13} strokeWidth={3} />
            </button>
          </div>
        ))}
      </div>
    ) : null

  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 text-foreground">
      {announcementVisible && (
        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className={`relative w-full ${isBottom ? 'max-w-[calc(100%-1rem)] sm:max-w-[760px]' : 'max-w-3xl'} rounded-[25px] bg-[#202127] px-5 py-[18px] pr-[66px] text-left text-white shadow-[0_8px_28px_rgba(0,0,0,0.24)] sm:px-6 sm:py-5 sm:pr-[76px]`}
          aria-label="Kurucudan önemli duyuru"
        >
          <h3 className="text-[15px] font-semibold leading-[1.35] tracking-[-0.015em] text-[#f1f1f3] sm:text-[16px]">
            Önemli bir duyuru: Yeni yolum, yeni odağım
          </h3>
          <p className="mt-2 text-[13px] leading-[1.48] text-[#b7b7c0] sm:text-[14px]">
            Bugün bir karar verdim: Üretmeyi ve projelerimi bırakmıyorum; ancak artık ana hedefim müzisyenlik. Yazılım projelerinde yapay zekâlarla çalışıp fikirlerimi hayata geçiriyorum. Asıl eserimi müzikte ortaya koymak istiyorum.
          </p>
          <p className="mt-2 text-[13px] leading-[1.48] text-[#b7b7c0] sm:text-[14px]">
            <span className="font-semibold text-[#ededf0]">Mini açık kaynak olacak.</span> Kodlarını gizli anahtarlar ve özel bilgilerden arındırdıktan sonra herkesle paylaşacağım.
          </p>
          <div className="mt-3 text-[11px] font-medium text-[#d6d6dc] sm:text-[12px]">
            Bu bir veda değil, yeni bir başlangıç. <span className="text-[#8f9099]">— Ahmet Avcı</span>
          </div>
          <a
            href="https://github.com/minihizmet-crypto/Miji/tree/ui/gemini-dark-20261015"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Mini AI GitHub kaynak kodunu aç"
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#17181d] px-3.5 py-2 text-[12px] font-medium text-[#e2e2e8] transition hover:bg-[#2b2c33] hover:text-white"
          >
            <Github size={15} strokeWidth={1.9} />
            GitHub'da projeyi incele
            <ExternalLink size={13} strokeWidth={1.9} />
          </a>
          <button
            type="button"
            aria-label="Duyuruyu kapat"
            title="Kapat"
            onClick={() => {
              setAnnouncementVisible(false)
              try { localStorage.setItem('mini_gemini_dark_founder_notice_dismissed', '1') } catch {}
            }}
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#17181d] text-[#bfc0c8] transition-colors hover:bg-[#2b2c33] hover:text-white sm:right-4 sm:top-4 sm:h-11 sm:w-11"
          >
            <X size={21} strokeWidth={1.8} />
          </button>
        </motion.aside>
      )}
      <motion.div
        ref={wrapperRef}
        className={`mini-composer w-full ${isBottom ? 'max-w-[calc(100%-1rem)] sm:max-w-[760px]' : 'max-w-3xl'} border bg-white dark:bg-[#1e1f20] focus-within:border-stone-300 dark:focus-within:border-[#5f6368] focus-within:shadow-[0_4px_24px_rgba(0,0,0,0.10)] dark:focus-within:shadow-[0_4px_28px_rgba(0,0,0,0.35)] ${
          isDragging
            ? 'border-blue-500 bg-blue-50/20 ring-2 ring-blue-400/50 dark:bg-blue-950/20'
            : 'border-stone-200 dark:border-[#3c4043]'
        } shadow-[0_2px_14px_rgba(0,0,0,0.12)] transition-colors dark:shadow-[0_2px_14px_rgba(0,0,0,0.35)]`}
        initial={false}
        style={{ borderRadius: isBottom ? 28 : 32, minHeight: isBottom ? undefined : 68 }}
        onClick={handleActivate}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isBottom ? (
          <div className="flex w-full flex-col">
            {attachmentStrip}
            <div className="px-5 pb-1 pt-3.5">{textInput}</div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 pb-3">
              {plusBtn}
              {modePill}
              {modelPill}
              {deepChip}
              <div className="flex-1" />
              {hasText ? sendBtn : micBtn}
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col">
            {attachmentStrip}
            <div className="flex w-full items-center gap-1.5 p-3 max-sm:px-2">
              {plusBtn}
              {textInput}
              {deepChip}
              {modelPill}
              {modePill}
              {hasText ? sendBtn : micBtn}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  )
}

export { AIChatInput }