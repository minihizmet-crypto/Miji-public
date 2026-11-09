'use client'

import * as React from 'react'
import { useState, useEffect, useRef } from 'react'
import { Lightbulb, Mic, Globe, Paperclip, Send, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

const PLACEHOLDERS = [
  'Ne yapmak istersin?',
  'Bir web sitesi oluştur',
  'Bir hikaye yaz',
  'Kodumu düzelt',
  'Bu konuyu araştır'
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
  onFileDrop
}: {
  onSend?: (value: string, options: { think: boolean; deepSearch: boolean }) => void
  onAttach?: () => void
  onVoice?: () => void
  onRemoveAttachment?: (index: number) => void
  onThinkChange?: (active: boolean) => void
  onDeepSearchChange?: (active: boolean) => void
  variant?: 'center' | 'bottom'
  attachments?: { kind: 'image' | 'file'; name: string; data: string }[]
  onFileDrop?: (files: File[]) => void
}) => {
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [showPlaceholder, setShowPlaceholder] = useState(true)
  const [isActive, setIsActive] = useState(false)
  const [thinkActive, setThinkActive] = useState(false)
  const [deepSearchActive, setDeepSearchActive] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [announcementVisible, setAnnouncementVisible] = useState(() => {
    try {
      return localStorage.getItem('mini_musician_announcement_v2_dismissed') !== '1'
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
    onSend?.(inputValue.trim(), { think: thinkActive, deepSearch: deepSearchActive })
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

  return (
    <div className="w-full flex flex-col items-center gap-3 text-foreground">
      {announcementVisible && (
        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className={`relative w-full ${variant === "bottom" ? "max-w-[calc(100%-1rem)] sm:max-w-3xl" : "max-w-3xl"} overflow-hidden rounded-[25px] border border-white/[0.09] bg-[#191a20] px-4 py-4 text-white shadow-[0_12px_36px_rgba(0,0,0,0.28)] sm:px-5 sm:py-[18px]`}
          aria-label="Kurucudan önemli duyuru"
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.055] via-transparent to-indigo-500/[0.09]" />
          <div className="relative flex items-start gap-3 pr-7">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold tracking-[-0.01em] text-[#f4f4f5] sm:text-[15px]">
                Kurucudan önemli bir açıklama
              </div>
              <p className="mt-1.5 max-w-[620px] text-[12px] leading-[1.55] text-[#a7a7b0] sm:text-[13px]">
                Yeni dönemde ana odağım müzik ve müzisyenlik. Üretmeye ve projelerime devam edeceğim; ancak bundan sonra önceliğim kendi müziğimi üretmek olacak. Yazılım tarafında yapay zekâlarla çalışarak fikirlerimi hayata geçiriyorum; asıl eserimi ise müzikte görüyorum.
              </p>
              <p className="mt-2 max-w-[620px] text-[12px] leading-[1.55] text-[#a7a7b0] sm:text-[13px]">
                <span className="font-semibold text-[#ededf0]">Mini yoluna devam ediyor.</span> Kaynak kodlarını gizli anahtar ve özel bilgilerden arındırıp herkesin inceleyebileceği ve geliştirebileceği şekilde açık kaynak olarak paylaşacağım.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-[#d6d6dc] sm:text-xs">
                <span>Bu bir son değil, yeni bir başlangıç.</span>
                <span className="text-[#777985]">— Ahmet Avcı</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Duyuruyu kapat"
            title="Kapat"
            onClick={() => {
              setAnnouncementVisible(false)
              try { localStorage.setItem("mini_musician_announcement_v2_dismissed", "1") } catch {}
            }}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[#85858f] transition-colors hover:bg-white/[0.08] hover:text-white sm:right-3.5 sm:top-3.5"
          >
            <X size={19} strokeWidth={1.8} />
          </button>
        </motion.aside>
      )}
      <motion.div
        ref={wrapperRef}
        className={`w-full ${variant === 'bottom' ? 'max-w-[calc(100%-1rem)] sm:max-w-3xl' : 'max-w-3xl'} bg-white dark:bg-stone-900 border ${
          isDragging
            ? 'border-blue-500 ring-2 ring-blue-400/50 bg-blue-50/20 dark:bg-blue-950/20'
            : 'border-stone-200 dark:border-stone-800'
        } shadow-sm transition-colors`}
        initial={false}
        animate={{ height: isActive || inputValue || attachments.length > 0 ? 'auto' : 68 }}
        transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        style={{ overflow: 'hidden', borderRadius: 32, minHeight: 68 }}
        onClick={handleActivate}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-stretch w-full h-full">
          {attachments.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto px-4 pt-3 pb-1 no-scrollbar">
              {attachments.map((attachment, index) => (
                <div
                  key={index}
                  className="relative shrink-0 h-20 w-20 overflow-visible"
                >
                  {attachment.kind === 'image' ? (
                    <img
                      src={attachment.data}
                      alt="Yüklenen görsel"
                      className="block h-20 w-20 rounded-2xl object-cover border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-950"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-700">
                      <Paperclip size={22} />
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label="Fotoğrafı kaldır"
                    title="Kaldır"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveAttachment?.(index)
                    }}
                    className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow-md border-2 border-white dark:border-stone-900 hover:bg-red-600 transition"
                  >
                    <X size={13} strokeWidth={3} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {/* Input Row */}
          <div className="flex items-center gap-2 p-3 rounded-full bg-transparent w-full">
            <button
              className="p-3 rounded-full hover:bg-muted transition"
              title="Dosya ekle"
              type="button"
              tabIndex={-1}
              onClick={e => {
                e.stopPropagation()
                onAttach?.()
              }}
            >
              <Paperclip size={20} />
            </button>

            <div className="relative flex-1">
              <input
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') submit()
                }}
                className="flex-1 !border-0 !outline-none focus:!border-0 focus:!outline-none focus:ring-0 rounded-md py-2 text-base bg-transparent w-full font-normal appearance-none"
                style={{ position: 'relative', zIndex: 1, border: 'none', outline: 'none', boxShadow: 'none' }}
                onFocus={handleActivate}
              />
              <div className="absolute left-0 top-0 w-full h-full pointer-events-none flex items-center px-3 py-2">
                <AnimatePresence mode="wait">
                  {showPlaceholder && !isActive && !inputValue && (
                    <motion.span
                      key={placeholderIndex}
                      className="absolute left-0 top-1/2 -translate-y-1/2 text-muted-foreground select-none pointer-events-none"
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        zIndex: 0
                      }}
                      variants={placeholderContainerVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      {PLACEHOLDERS[placeholderIndex]
                        .split('')
                        .map((char, i) => (
                          <motion.span
                            key={i}
                            variants={letterVariants}
                            style={{ display: 'inline-block' }}
                          >
                            {char === ' ' ? '\u00A0' : char}
                          </motion.span>
                        ))}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <button
              className="p-3 rounded-full hover:bg-muted transition"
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
            <button
              onClick={submit}
              className="flex items-center gap-1 bg-primary text-primary-foreground hover:opacity-90 p-3 rounded-full font-medium justify-center"
              title="Gönder"
              type="button"
              tabIndex={-1}
            >
              <Send size={18} />
            </button>
          </div>

          {/* Expanded Controls */}
          <motion.div
            className="w-full flex justify-start px-4 pb-3.5 items-center text-sm"
            variants={{
              hidden: {
                opacity: 0,
                y: 10,
                pointerEvents: 'none' as const,
                transition: { duration: 0.2 }
              },
              visible: {
                opacity: 1,
                y: 0,
                pointerEvents: 'auto' as const,
                transition: { duration: 0.3, delay: 0.05 }
              }
            }}
            initial="hidden"
            animate={isActive || inputValue ? 'visible' : 'hidden'}
            style={{ marginTop: 6 }}
          >
            <div className="flex gap-3 items-center">
              <button
                className={`flex items-center gap-1 px-4 py-2 rounded-full transition-all font-medium group ${
                  thinkActive
                    ? 'bg-blue-600/10 outline outline-blue-600/60 text-blue-950 dark:text-blue-200'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                title="Düşün"
                type="button"
                onClick={e => {
                  e.stopPropagation()
                  setThinkActive(a => {
                    const next = !a
                    onThinkChange?.(next)
                    return next
                  })
                }}
              >
                <Lightbulb
                  className="group-hover:fill-yellow-300 transition-all"
                  size={18}
                />
                Düşün
              </button>

              <motion.button
                className={`flex items-center px-4 gap-1 py-2 rounded-full transition font-medium whitespace-nowrap overflow-hidden justify-start ${
                  deepSearchActive
                    ? 'bg-blue-600/10 outline outline-blue-600/60 text-blue-950 dark:text-blue-200'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                title="Derin arama"
                type="button"
                onClick={e => {
                  e.stopPropagation()
                  setDeepSearchActive(a => {
                    const next = !a
                    onDeepSearchChange?.(next)
                    return next
                  })
                }}
                initial={false}
                animate={{
                  width: deepSearchActive ? 125 : 36,
                  paddingLeft: deepSearchActive ? 8 : 9
                }}
              >
                <div className="flex-1">
                  <Globe size={18} />
                </div>
                <motion.span
                  className="pb-[2px]"
                  initial={false}
                  animate={{ opacity: deepSearchActive ? 1 : 0 }}
                >
                  Derin arama
                </motion.span>
              </motion.button>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}

export { AIChatInput }