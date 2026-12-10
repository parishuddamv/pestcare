import { useEffect } from 'react'

/** Blocks that fade up as they scroll into view. Cards stagger within their row. */
const CARDS = '.photo-card, .space-card, .blog-card, .plan, .process-step, .sign-card, .why-card, .contact-cards, .map-card, .local-card'
const BLOCKS = '.feature-strip, .benefit-band, .trust-band, .areas-band, .site-section'

/**
 * Gentle reveal-on-scroll for the public site. Only elements that start below the visible
 * screen are hidden, and only once the observer is watching them, so nothing above the fold
 * flickers and content that loads later (API data) is picked up too.
 * Does nothing when the visitor prefers reduced motion or the browser lacks IntersectionObserver.
 */
export function useReveal(root: string, key: string) {
  useEffect(() => {
    if (!root) return
    const container = document.querySelector(root)
    if (!container || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const seen = new WeakSet<Element>()
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        e.target.classList.add('rv-in')
        io.unobserve(e.target)
        // Clean up after the animation so hover transforms work normally.
        window.setTimeout(() => e.target.classList.remove('rv', 'rv-in'), 1200)
      })
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })

    const scan = () => {
      const fold = window.innerHeight
      const targets = [
        ...Array.from(container.querySelectorAll(CARDS)),
        // A section animates as a whole only if it has no cards of its own (those animate instead).
        ...Array.from(container.querySelectorAll(BLOCKS)).filter((el) => !el.querySelector(CARDS)),
      ]
      targets.forEach((el) => {
        if (seen.has(el)) return
        seen.add(el)
        if (el.getBoundingClientRect().top < fold) return // already visible: leave alone
        const siblings = el.parentElement ? Array.from(el.parentElement.children) : []
        const i = Math.max(0, siblings.indexOf(el))
        ;(el as HTMLElement).style.setProperty('--rv-delay', `${Math.min(i, 5) * 70}ms`)
        el.classList.add('rv')
        io.observe(el)
      })
    }

    scan()
    const mo = new MutationObserver(() => scan())
    mo.observe(container, { childList: true, subtree: true })
    return () => {
      mo.disconnect()
      io.disconnect()
      container.querySelectorAll('.rv').forEach((el) => el.classList.remove('rv', 'rv-in'))
    }
  }, [root, key])
}
