"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

type FieldContextValue = {
  id: string;
  name?: string;
};

const FieldContext = React.createContext<FieldContextValue>({ id: "" });

const Field = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { name?: string }
>(({ className, name, ...props }, ref) => {
  const id = React.useId();
  return (
    <FieldContext.Provider value={{ id, name }}>
      <div ref={ref} className={cn("space-y-2", className)} {...props} />
    </FieldContext.Provider>
  );
});
Field.displayName = "Field";

const FieldLabel = React.forwardRef<
  React.ElementRef<typeof Label>,
  React.ComponentPropsWithoutRef<typeof Label>
>(({ className, children, id, ...props }, ref) => {
  const ctx = React.useContext(FieldContext);
  return (
    <Label ref={ref} htmlFor={id || ctx.id} className={className} {...props}>
      {children}
    </Label>
  );
});
FieldLabel.displayName = "FieldLabel";

const FieldError = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, ...props }, ref) => {
  if (!children) return null;
  return (
    <p ref={ref} className={cn("text-sm font-medium text-destructive", className)} {...props}>
      {children}
    </p>
  );
});
FieldError.displayName = "FieldError";

export { Field, FieldLabel, FieldError };
