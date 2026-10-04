"use client";

import { CheckCircle2Icon } from "lucide-react";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const STEPS = ["Account", "Plan", "Confirm"] as const;
type Step = 0 | 1 | 2;

const plans = [
  {
    description: "Free forever, up to 3 projects",
    id: "hobby",
    label: "Hobby",
  },
  { description: "$12/mo — unlimited projects", id: "pro", label: "Pro" },
  { description: "$49/mo — collaboration tools", id: "team", label: "Team" },
];

export function TokenSignupPattern({
  onGoogle,
  onCreateAccount,
}: {
  onGoogle?: () => void;
  onCreateAccount?: (data: { name: string; email: string; password: string; plan: string }) => Promise<boolean> | void;
}) {
  const [step, setStep] = useState<Step>(0);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [data, setData] = useState({
    email: "",
    name: "",
    password: "",
    newsletter: true,
    plan: "hobby",
  });

  const handleAccount = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setData((d) => ({
      ...d,
      email: (fd.get("email") as string) || "",
      name: (fd.get("name") as string) || "",
      password: (fd.get("password") as string) || "",
    }));
    setStep(1);
  };

  const handlePlan = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setData((d) => ({
      ...d,
      newsletter: fd.get("newsletter") === "on",
      plan: (fd.get("plan") as string) || "hobby",
    }));
    setStep(2);
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      if (onCreateAccount) {
        const ok = await onCreateAccount({
          name: data.name,
          email: data.email,
          password: data.password,
          plan: data.plan,
        });
        if (ok === false) return;
      } else {
        await new Promise((r) => setTimeout(r, 800));
      }
      setDone(true);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-4 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-success/10">
          <CheckCircle2Icon className="size-6 text-success" />
        </div>
        <div className="space-y-1">
          <p className="font-semibold">Hesap oluşturuldu!</p>
          <p className="text-muted-foreground text-sm">
            Hoş geldin, {data.name}. Girişine devam etmek için yönlendiriliyorsun.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      {onGoogle && (
        <Button
          onClick={onGoogle}
          type="button"
          variant="outline"
          className="w-full rounded-full bg-white text-black hover:bg-white/90 border-0"
        >
          <svg className="w-4 h-4 mr-1" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Google ile devam et
        </Button>
      )}

      <div className="flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div className="flex items-center gap-2" key={label}>
            <div className="flex items-center gap-1.5">
              <div
                className={`flex size-6 items-center justify-center rounded-full font-semibold text-xs transition-colors ${
                  i < step
                    ? "bg-primary text-primary-foreground"
                    : i === step
                      ? "border-2 border-primary text-primary"
                      : "border border-border text-muted-foreground"
                }`}
              >
                {i < step ? <CheckCircle2Icon className="size-3.5" /> : i + 1}
              </div>
              <span
                className={`font-medium text-xs ${i === step ? "text-foreground" : "text-muted-foreground"}`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`h-px min-w-6 flex-1 ${i < step ? "bg-primary" : "bg-border"}`}
              />
            )}
          </div>
        ))}
      </div>

      {step === 0 && (
        <form className="gap-4 flex flex-col" onSubmit={handleAccount}>
          <Field name="name">
            <FieldLabel>Ad soyad</FieldLabel>
            <Input
              defaultValue={data.name}
              placeholder="Adın Soyadın"
              required
            />
            <FieldError />
          </Field>
          <Field name="email">
            <FieldLabel>E-posta</FieldLabel>
            <Input
              defaultValue={data.email}
              placeholder="ornek@eposta.com"
              required
              type="email"
            />
            <FieldError />
          </Field>
          <Field name="password">
            <FieldLabel>Şifre</FieldLabel>
            <Input
              defaultValue={data.password}
              placeholder="En az 6 karakter"
              required
              minLength={6}
              type="password"
            />
            <FieldError />
          </Field>
          <Button className="w-full" type="submit">
            Devam
          </Button>
        </form>
      )}

      {step === 1 && (
        <form className="gap-4 flex flex-col" onSubmit={handlePlan}>
          <Field name="plan">
            <FieldLabel>Plan seç</FieldLabel>
            <RadioGroup className="gap-3" defaultValue={data.plan} name="plan">
              {plans.map((p) => (
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50 has-[input[data-checked]]:border-primary/40 has-[input[data-checked]]:bg-accent/50"
                  key={p.id}
                >
                  <RadioGroupItem id={`plan-${p.id}`} className="mt-0.5" value={p.id} />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-sm">{p.label}</span>
                    <span className="text-muted-foreground text-xs">
                      {p.description}
                    </span>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </Field>
          <Label className="flex items-center gap-2 font-normal text-sm">
            <Checkbox defaultChecked={data.newsletter} name="newsletter" />
            Yeni özellikler ve ipuçlarını bana gönder
          </Label>
          <div className="flex gap-3">
            <Button
              className="flex-1"
              onClick={() => setStep(0)}
              type="button"
              variant="outline"
            >
              Geri
            </Button>
            <Button className="flex-1" type="submit">
              Devam
            </Button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="divide-y rounded-lg border">
            {[
              { label: "Ad", value: data.name },
              { label: "E-posta", value: data.email },
              {
                label: "Plan",
                value:
                  plans.find((p) => p.id === data.plan)?.label ?? data.plan,
              },
              { label: "Güncellemeler", value: data.newsletter ? "Evet" : "Hayır" },
            ].map(({ label, value }) => (
              <div
                className="flex items-center justify-between px-4 py-3 text-sm"
                key={label}
              >
                <span className="text-muted-foreground">{label}</span>
                <span className="font-medium">{value}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <Button
              className="flex-1"
              onClick={() => setStep(1)}
              type="button"
              variant="outline"
            >
              Geri
            </Button>
            <Button
              className="flex-1"
              loading={loading}
              onClick={handleConfirm}
            >
              Hesap oluştur
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default TokenSignupPattern;
