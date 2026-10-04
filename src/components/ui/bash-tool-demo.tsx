import { BashTool } from "@/components/ui/bash-tool";

export default function Demo() {
  return (
    <div className="flex items-center justify-center w-full min-h-screen bg-background p-8 overflow-hidden">
      <div className="w-full max-w-md">
        <BashTool
          state="running"
          command="pnpm test --filter ./apps/web -- --runInBand"
          approval={{
            onSkip: () => {},
            onRun: () => {},
          }}
        />
      </div>
    </div>
  );
}
