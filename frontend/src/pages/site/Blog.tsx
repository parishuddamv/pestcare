import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bug, CalendarDays, Clock, CloudRain, Droplets, House, LayoutGrid, Leaf, Rat, ShieldCheck } from 'lucide-react'
import { Photo, SkeletonCards, SkeletonPage } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { ErrorText, useCachedGet } from '../../components/ui'
import type { BlogCategory, BlogPost, BlogSummary } from '../../types'
import { formatDate } from '../../utils'

export const BLOG_CATEGORIES: { value: BlogCategory; label: string; icon: ReactNode; tone?: 'green' | 'gold' | 'coral' | 'amber' }[] = [
  { value: 'COCKROACH', label: 'Cockroach Control', icon: <Bug size={16} />, tone: 'coral' },
  { value: 'MOSQUITO', label: 'Mosquito Control', icon: <Droplets size={16} />, tone: 'green' },
  { value: 'TERMITE', label: 'Termite Protection', icon: <House size={16} />, tone: 'gold' },
  { value: 'RODENT', label: 'Rodent Control', icon: <Rat size={16} />, tone: 'green' },
  { value: 'GENERAL', label: 'General Prevention', icon: <Leaf size={16} />, tone: 'green' },
  { value: 'MONSOON', label: 'Monsoon Care', icon: <CloudRain size={16} />, tone: 'amber' },
]
const blogImage = (c: BlogCategory) => `/images/site/photos/blog/${c.toLowerCase()}.webp`
const blogFallback = (c: BlogCategory) => `/images/site/blog/${c.toLowerCase()}.svg`
const catInfo = (c: BlogCategory) => BLOG_CATEGORIES.find((x) => x.value === c) ?? BLOG_CATEGORIES[4]

export function SiteBlog() {
  const { open } = useInspection()
  const [category, setCategory] = useState<BlogCategory | ''>('')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const { data, loading } = useCachedGet<BlogSummary[]>(`/api/blog?sort=${sort}${category ? `&category=${category}` : ''}`)

  return (
    <div className="site-page">
      <section className="site-section page-title with-art">
        <div>
          <span className="eyebrow-green"><Leaf size={15} /> Pest tips &amp; advice</span>
          <h1 className="two-tone">Smart Tips for a Pest-Free Home</h1>
          <p className="lead">Practical advice from pest control experts to help you protect your family and home all year round.</p>
        </div>
        <span className="shield-art" aria-hidden><ShieldCheck size={120} strokeWidth={1} /></span>
      </section>

      <section className="site-section">
        <div className="blog-filters">
          <button className={`chip ${category === '' ? 'chip-on' : ''}`} onClick={() => setCategory('')}><LayoutGrid size={16} /> All Tips</button>
          {BLOG_CATEGORIES.map((c) => (
            <button key={c.value} className={`chip ${category === c.value ? 'chip-on' : ''}`} onClick={() => setCategory(c.value)}>
              {c.icon} {c.label}
            </button>
          ))}
          <select value={sort} onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')} aria-label="Sort">
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>
      </section>

      <section className="site-section" style={{ paddingTop: 0 }}>
        {loading ? <SkeletonCards count={4} className="blog-grid" /> : data?.length === 0 ? <p className="muted">No tips in this category yet.</p> : <BlogCards posts={data ?? []} />}
      </section>

      <section className="site-section">
        <div className="cta-banner">
          <ShieldCheck size={40} className="text-green" />
          <div>
            <h3>Need Professional Help?</h3>
            <p>Our experts are here to help you with safe and effective pest control solutions.</p>
          </div>
          <button className="btn btn-primary" onClick={() => open()}><CalendarDays size={18} /> Book an Inspection Today</button>
        </div>
      </section>
    </div>
  )
}

export function BlogCards({ posts }: { posts: BlogSummary[] }) {
  return (
    <div className="blog-grid">
      {posts.map((p) => {
        const c = catInfo(p.category)
        return (
          <Link key={p.id} to={`/tips/${p.slug}`} className="blog-card">
            <Photo src={p.coverImageUrl || blogImage(p.category)} fallback={blogFallback(p.category)} alt={p.title} icon={c.icon} />
            <div className="blog-card-body">
              <span className={`cat-tag ${c.tone ?? ''}`}>{c.label}</span>
              <h3>{p.title}</h3>
              {p.excerpt && <p>{p.excerpt}</p>}
              <div className="blog-meta">
                {p.publishedAt && <span><CalendarDays size={14} /> {formatDate(p.publishedAt).replace(/^\w+,\s/, '')}</span>}
                <span><Clock size={14} /> {p.readMinutes} min read</span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export function SiteArticle() {
  const { slug } = useParams()
  const { open } = useInspection()
  const { data: p, loading, error } = useCachedGet<BlogPost>(`/api/blog/${slug}`)
  if (loading) return <SkeletonPage />
  if (error || !p) return <div className="site-section"><ErrorText error={error ?? 'Article not found'} /></div>
  const c = catInfo(p.category)
  return (
    <div className="site-section">
      <article className="article">
        <Link to="/tips" className="learn-more"><ArrowLeft size={16} /> All tips</Link>
        <div style={{ marginTop: '1rem' }}><span className={`cat-tag ${c.tone ?? ''}`}>{c.label}</span></div>
        <h1>{p.title}</h1>
        <div className="blog-meta">
          {p.publishedAt && <span><CalendarDays size={14} /> {formatDate(p.publishedAt)}</span>}
          <span><Clock size={14} /> {p.readMinutes} min read</span>
        </div>
        <div className="article-cover"><Photo src={p.coverImageUrl || blogImage(p.category)} fallback={blogFallback(p.category)} alt={p.title} priority /></div>
        <div className="prose">{renderMarkdown(p.content)}</div>
        <div className="cta-banner" style={{ marginTop: '2rem' }}>
          <div><h3>Still seeing pests?</h3><p>Book a free inspection and our expert will recommend the right treatment.</p></div>
          <button className="btn btn-primary" onClick={() => open()}>Book Inspection</button>
        </div>
      </article>
    </div>
  )
}

/** Renders the small markdown subset used by articles as React elements (no HTML injection). */
export function renderMarkdown(src: string): ReactNode[] {
  const blocks = src.replace(/\r/g, '').split(/\n{2,}/)
  const inline = (text: string): ReactNode[] =>
    text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part)
  return blocks.map((b, i) => {
    const t = b.trim()
    if (t.startsWith('## ')) return <h2 key={i}>{inline(t.slice(3))}</h2>
    if (t.startsWith('# ')) return <h2 key={i}>{inline(t.slice(2))}</h2>
    const lines = t.split('\n')
    if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
      return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s+/, ''))}</li>)}</ul>
    }
    return <p key={i}>{inline(t.replace(/\n/g, ' '))}</p>
  })
}
