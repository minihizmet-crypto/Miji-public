import TodoList from "@/components/ui/task-list";

export default function Default() {
  return (
    <div className="flex min-h-[340px] w-full items-center justify-center bg-neutral-100 p-8">
      <div className="w-full max-w-sm">
        <TodoList />
      </div>
    </div>
  );
}
