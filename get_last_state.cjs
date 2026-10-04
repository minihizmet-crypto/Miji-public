const fs = require('fs');
const readline = require('readline');

async function extract() {
  const fileStream = fs.createReadStream('/data/data/com.termux/files/home/.gemini/antigravity-cli/brain/42c31a70-f0ad-4e60-961e-4cca3b270da2/.system_generated/logs/transcript_full.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let lastCode = "";
  let lastStep = 0;

  for await (const line of rl) {
    if (line.includes('VoiceMode.tsx')) {
      try {
        const obj = JSON.parse(line);
        if (obj.step_index >= 1977) break; // Stop before the rewrite

        if (obj.tool_calls) {
          for (const call of obj.tool_calls) {
            if (call.name === 'write_to_file' && call.args && call.args.TargetFile && call.args.TargetFile.includes('VoiceMode.tsx')) {
              lastCode = call.args.CodeContent;
              lastStep = obj.step_index;
            } else if (call.name === 'replace_file_content' && call.args && call.args.TargetFile && call.args.TargetFile.includes('VoiceMode.tsx')) {
              // We'd have to apply the patch, but for now let's just see if we found a write_to_file
              lastStep = obj.step_index;
            }
          }
        }
      } catch (e) {}
    }
  }
  
  if (lastCode) {
     fs.writeFileSync('VoiceMode_before_camera.tsx', lastCode);
     console.log("Extracted VoiceMode from step", lastStep);
  } else {
     console.log("No write_to_file found before 1977.");
  }
}
extract();
