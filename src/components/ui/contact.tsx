import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { submitContactMessage } from "@/lib/contact";

interface ContactSectionProps {
  /** The title for the contact section. */
  title?: string;
  /** The subtitle or main message for the introductory part. */
  mainMessage?: string;
  /** The contact email to display. */
  contactEmail?: string;
  /** Array of social media links. Each object should have an 'id', 'name', 'iconSrc', and 'href'. */
  socialLinks?: Array<{ id: string; name: string; iconSrc: string; href: string }>;
  /** Placeholder image for the background. */
  backgroundImageSrc?: string;
  /** Callback function when the form is submitted. */
  onSubmit?: (data: any) => void;
}

const defaultSocialLinks = [
  { id: '2', name: 'Instagram', iconSrc: 'https://cdn.21st.dev/assets/mirror/44/44b8583767405ed5e936cf3fb180139ac3e4a452fe1132b40abc0765003a25e5.svg', href: '#instagram' },
  { id: '3', name: 'LinkedIn', iconSrc: 'https://cdn.21st.dev/assets/mirror/26/2687ac468d96bd03e748dc8646ef6465cb4cc7f34b96e1d0bc86fcb3dd79121a.svg', href: '#linkedin' },
];

const projectTypeOptions = [
  'Website', 'Mobile App', 'Web App', 'E-Commerce',
  'Brand Identity', '3D & Animation', 'Social Media Marketing',
  'Brand Strategy & Consulting', 'Other'
];

export const ContactSection: React.FC<ContactSectionProps> = ({
  title = "We can turn your dream project into reality",
  mainMessage = "Let's talk! 👋",
  contactEmail = "minihizmet@gmail.com",
  socialLinks = defaultSocialLinks,
  backgroundImageSrc = "https://cdn.21st.dev/assets/mirror/96/96fdf2b6baa37ce1a93e8bbc4f9af1ad007f689c5df9b1b78d2f7a8df47a450b.jpg",
  onSubmit,
}) => {
  const [formData, setFormData] = React.useState({
    name: '',
    email: '',
    message: '',
    projectType: [] as string[],
  });
  const [submitting, setSubmitting] = React.useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (type: string, checked: boolean) => {
    setFormData((prev) => {
      const currentTypes = prev.projectType;
      if (checked) {
        return { ...prev, projectType: [...currentTypes, type] };
      } else {
        return { ...prev, projectType: currentTypes.filter((t) => t !== type) };
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (onSubmit) {
      onSubmit(formData);
      return;
    }
    // ŞİMDİLİK: gönder butonu çalışır, mesaj "boşluğa" (kuyruğa) atılır.
    setSubmitting(true);
    try {
      await submitContactMessage(formData);
      toast.success("Mesajınız alındı! En kısa sürede dönüş yapacağız. ✨");
      setFormData({ name: '', email: '', message: '', projectType: [] });
    } catch {
      toast.error("Bir sorun oluştu, lütfen tekrar deneyin.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="relative min-h-screen w-full overflow-hidden bg-background">
      {/* Background Image and Animated Bubbles */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-500 ease-in-out"
        style={{ backgroundImage: `url(${backgroundImageSrc})` }}
      >
        {/* Animated Bubbles */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          {Array.from({ length: 15 }).map((_, i) => (
            <div
              key={i}
              className="absolute bg-white/20 rounded-full opacity-0 bubble"
              style={{
                width: `${Math.random() * 20 + 10}px`,
                height: `${Math.random() * 20 + 10}px`,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 10}s`,
                animationDuration: `${Math.random() * 20 + 10}s`,
                ['--rand-x-offset' as any]: Math.random() > 0.5 ? 1 : -1,
              }}
            />
          ))}
        </div>
      </div>
      {/* Main Content Overlay */}
      <div className="relative z-10 flex flex-col items-center justify-between w-full h-full p-4 md:p-8 lg:p-12">
        {/* Top Navigation */}
        <nav className="w-full max-w-7xl flex items-center justify-between p-4 bg-card/70 backdrop-blur-sm rounded-lg shadow-lg mb-8">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-xl text-primary">Mini AI</span>
          </div>
          <div className="hidden md:flex items-center space-x-6">
            {['Who we are', 'Services', 'Case studies', 'Blog'].map((item) => (
              <a key={item} href={`#${item.toLowerCase().replace(' ', '-')}`} className="text-foreground hover:text-primary transition-colors">
                {item}
              </a>
            ))}
            <Button variant="default">Get in touch</Button>
          </div>
          <Button variant="default" className="md:hidden">Menu</Button>
        </nav>

        {/* Main Section - Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full max-w-7xl p-4 md:p-8 rounded-xl flex-grow">
          {/* Left Side: Title */}
          <div className="flex flex-col justify-end p-4 lg:p-8">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground leading-tight drop-shadow-lg max-w-lg">
              {title}
            </h1>
          </div>

          {/* Right Side: Contact Form */}
          <div className="bg-background/90 p-6 md:p-8 rounded-lg shadow-xl border border-border">
            <h2 className="text-2xl font-bold text-foreground mb-6">{mainMessage}</h2>

            {/* Email & Socials */}
            <div className="mb-6">
              <p className="text-muted-foreground mb-2">Mail us at</p>
              <a href={`mailto:${contactEmail}`} className="text-primary hover:underline font-medium">
                {contactEmail}
              </a>
              <div className="flex items-center space-x-3 mt-4">
                <span className="text-muted-foreground">OR</span>
                {socialLinks.map((link) => (
                  <Button key={link.id} variant="outline" size="icon" asChild>
                    <a href={link.href} aria-label={link.name}>
                      <img src={link.iconSrc} alt={link.name} className="h-4 w-4 dark:invert" />
                    </a>
                  </Button>
                ))}
              </div>
            </div>

            <hr className="my-6 border-border" />
            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              <p className="text-muted-foreground">Leave us a brief message</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Your name</Label>
                  <Input id="name" name="name" placeholder="Your name" value={formData.name} onChange={handleChange} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" placeholder="Email" value={formData.email} onChange={handleChange} required />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">Briefly describe your project idea...</Label>
                <Textarea
                  id="message"
                  name="message"
                  placeholder="Briefly describe your project idea..."
                  className="min-h-[80px]"
                  value={formData.message}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="space-y-4">
                <p className="text-muted-foreground">I'm looking for...</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {projectTypeOptions.map((option) => (
                    <div key={option} className="flex items-center space-x-2">
                      <Checkbox
                        id={option.replace(/\s/g, '-').toLowerCase()}
                        checked={formData.projectType.includes(option)}
                        onCheckedChange={(checked) => handleCheckboxChange(option, checked as boolean)}
                      />
                      <Label htmlFor={option.replace(/\s/g, '-').toLowerCase()} className="text-sm font-normal">
                        {option}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Gönderiliyor..." : "Send a message"}
              </Button>
            </form>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bubble {
          0% { transform: translateY(0) translateX(0) scale(0.5); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateY(-100vh) translateX(calc(var(--rand-x-offset, 1) * 10vw)) scale(1.2); opacity: 0; }
        }
        .bubble { animation: bubble var(--animation-duration, 15s) ease-in-out infinite; animation-fill-mode: forwards; }
      `}</style>
    </section>
  );
};
