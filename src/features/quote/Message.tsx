import { Check, Copy, MessageCircle, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

/** A short, polite text for the dealer. It follows the quote until the visitor changes it by hand. */
export function Message({ text }: { text: string }) {
  const [own, setOwn] = useState<string | null>(null), [done, setDone] = useState<'' | 'yes' | 'no'>(''), box = useRef<HTMLTextAreaElement>(null), id = useId();
  const now = own ?? text;
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(''), 2600); return () => clearTimeout(t); }, [done]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(now); setDone('yes'); }
    catch { box.current?.select(); setDone('no'); }
  };
  return (
    <div className="qc-block">
      <h3>Send this to the dealer</h3>
      <p>Change anything you like. Then send the same message to two or three dealers and compare their answers.</p>
      <div className="field">
        <label className="sr" htmlFor={id}>Message for the dealer</label>
        <textarea id={id} ref={box} className="qc-text" value={now} onChange={(e) => setOwn(e.target.value === text ? null : e.target.value)} rows={8} />
      </div>
      <div className="qc-acts">
        <button type="button" className="btn compact" onClick={copy}>{done === 'yes' ? <Check className="icon" aria-hidden /> : <Copy className="icon" aria-hidden />}{done === 'yes' ? 'Copied' : 'Copy the message'}</button>
        <a className="btn compact plain" href={`https://wa.me/?text=${encodeURIComponent(now)}`} target="_blank" rel="noopener"><MessageCircle className="icon" aria-hidden />Open in WhatsApp</a>
        {own != null && <button type="button" className="text-btn" onClick={() => setOwn(null)}><RotateCcw className="icon" aria-hidden />Start again</button>}
      </div>
      <p className="small quiet" role="status">{done === 'yes' ? 'The message is on your clipboard.' : done === 'no' ? 'Your browser did not allow copying. The text is selected, so press Ctrl and C, or hold it to copy.' : 'You choose who gets it in WhatsApp. Nothing is sent from this page.'}</p>
    </div>
  );
}
