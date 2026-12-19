import { useState } from 'react';
import { Link } from 'react-router-dom';
import survey from '../../data/lineages/ningdu-research.json';

export function NingduGenealogy() {
  const [index, setIndex] = useState(0);
  const branch = survey.branches[index];
  return (
    <section id="ningdu" className="anchor-section exhibit-card mt-6 rounded-2xl p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-ink">宁都温氏 · 四房与修谱记录</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        <a className="text-accent underline" href={survey.origin} target="_blank" rel="noreferrer">温日森 2009 年的记述</a>
        提到四房共设九个谱局，但没有列出局名。谱局是组织修谱的人和机构，同一部谱可多次续修。下列房次据城西、鹅湖两谱的目录整理，尚待原谱核实。
      </p>
      <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {survey.branches.map((b, i) => (
          <button type="button" key={b.name} aria-pressed={index === i} onClick={() => setIndex(i)}
            className="rounded-xl border border-borderc bg-canvas p-3 text-left text-ink transition hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white">
            <span className="block text-xs opacity-80">{b.order} · 温{b.alias}</span>
            <span className="mt-1 block font-serif text-lg font-semibold">温{b.name}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="rounded-xl border border-borderc bg-canvas p-4 text-sm leading-relaxed">
        <h3 className="font-semibold text-ink">温誗之{branch.order} · 温{branch.name}</h3>
        <p className="my-2 text-ink">{branch.note}</p>
        <p className="text-xs text-ink-muted">可对读的村档 · 同名地和登记记录不能单独证明房属</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {branch.villages.map(([id, label]) => (
            <Link key={id} className="inline-flex items-center rounded-full border border-borderc bg-surface px-2.5 py-0.5 text-xs font-medium text-accent transition hover:border-accent hover:bg-accent hover:text-white" to={'/villages/'+id}>
              {label} ›
            </Link>
          ))}
        </div>
      </div>
      <h3 className="mt-5 font-semibold text-ink">查找九个谱局，从哪些卷册入手？</h3>
      {survey.books.map(book => (
        <details key={book.title} className="border-b border-borderc py-3 text-sm">
          <summary className="cursor-pointer font-medium text-ink">{book.title} · {book.focus}</summary>
          <p className="mt-2 leading-relaxed text-ink-muted">{book.note}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {book.refs.map(([label, url]) => <a key={url} className="text-accent underline" target="_blank" rel="noreferrer" href={url}>{label} ↗</a>)}
          </div>
        </details>
      ))}
    </section>
  );
}
