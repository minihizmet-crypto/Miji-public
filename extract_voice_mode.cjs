const fs = require('fs');
const readline = require('readline');

async function extract() {
  const fileStream = fs.createReadStream('/data/data/com.termux/files/home/.gemini/antigravity-cli/brain/42c31a70-f0ad-4e60-961e-4cca3b270da2/.system_generated/logs/transcript.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  for await (const line of rl) {
    if (line.includes('Writing VoiceMode.tsx') || line.includes('TargetFile')) {
      const obj = JSON.parse(line);
      if (obj.tool_calls) {
        for (const call of obj.tool_calls) {
          if (call.name === 'write_to_file' && call.args && call.args.TargetFile && call.args.TargetFile.includes('VoiceMode.tsx')) {
            console.log("Found write_to_file at step:", obj.step_index);
            fs.writeFileSync('VoiceMode_backup_' + obj.step_index + '.tsx', call.args.CodeContent);
          }
        }
      }
    }
  }
}
extract();
