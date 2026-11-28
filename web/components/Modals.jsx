// Dialogs: the defense (remediation) card, reset confirm, guide and cart.
import React, {useEffect, useRef} from 'react';
import {Icon} from './Icon.jsx';
import {useApp} from '../lib/context.js';
import {byId, money, photoSrc, placeholder} from '../lib/catalogue.js';
import {productNames} from '../i18n.js';

function Dialog({labelId, className, children}) {
  const {closeModal} = useApp();
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus();
    return () => previous?.focus?.();
  }, []);
  function trap(e) {
    if (e.key === 'Escape') return closeModal();
    if (e.key !== 'Tab') return;
    const focusable = [...ref.current.querySelectorAll('button,a,input,select,textarea,[tabindex="0"]')].filter(el => !el.disabled);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
      <section className={'modal ' + (className || '')} role="dialog" aria-modal="true" aria-labelledby={labelId} tabIndex={-1} ref={ref} onKeyDown={trap}>
        <button className="modal-close icon-button" aria-label={useApp().t.close} onClick={closeModal}><Icon name="close" /></button>
        {children}
      </section>
    </div>
  );
}

function DefenseModal({index}) {
  const {t, lessons, code, state, closeModal, openStep} = useApp();
  const lesson = lessons[index];
  const last = state.completed >= lessons.length;
  return (
    <Dialog labelId="modal-title" className="defense-modal">
      <span className="success-label"><Icon name="check" size={18} /> {t.success}</span>
      <h2 id="modal-title">{lesson.title}</h2>
      <p>{lesson.topic}</p>
      <div className="code-comparison">
        <div><h3>{t.vulnerable}</h3><pre>{code[index][0]}</pre></div>
        <div><h3>{t.secure}</h3><pre>{code[index][1]}</pre></div>
      </div>
      <h3>{t.why}</h3>
      <p>{lesson.remediation}</p>
      <button className="primary" onClick={() => { closeModal(); if (!last) openStep(state.completed); }}>{last ? t.close : t.next}</button>
    </Dialog>
  );
}

export function Modals() {
  const {t, lang, modal, defense, closeModal, resetLab, cart, removeFromCart} = useApp();
  if (defense !== null && defense !== undefined) return <DefenseModal index={defense} />;
  if (!modal) return null;

  if (modal === 'reset') {
    return (
      <Dialog labelId="modal-title">
        <h2 id="modal-title">{t.reset}</h2>
        <p>{t.resetConfirm}</p>
        <div className="dialog-actions">
          <button className="secondary" onClick={closeModal}>{t.cancel}</button>
          <button className="primary" onClick={resetLab}>{t.confirm}</button>
        </div>
      </Dialog>
    );
  }
  if (modal === 'guide') {
    return (
      <Dialog labelId="modal-title">
        <Icon name="book" size={30} />
        <h2 id="modal-title">{t.guideTitle}</h2>
        <p>{t.guideText}</p>
        <p className="muted">{t.legal}</p>
        <p className="muted">{t.fiction}</p>
        <button className="primary" onClick={closeModal}>{t.close}</button>
      </Dialog>
    );
  }
  // cart
  const total = cart.reduce((sum, id) => sum + (byId(id)?.price || 0), 0);
  return (
    <Dialog labelId="modal-title">
      <h2 id="modal-title">{t.cart}</h2>
      <p className="muted">{t.cartNote}</p>
      {!cart.length ? <p className="empty-state">{t.emptyCart}</p> : (
        <>
          {cart.map((id, i) => {
            const item = byId(id);
            return (
              <div className="cart-item" key={i}>
                <img src={photoSrc(item, 0)} alt="" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = placeholder(productNames.en[id - 1]); }} />
                <div><strong>{productNames[lang]?.[id - 1] || productNames.en[id - 1]}</strong><span className="num">{money(item.price, lang)}</span></div>
                <button className="icon-button" aria-label={t.remove} onClick={() => removeFromCart(i)}><Icon name="close" size={18} /></button>
              </div>
            );
          })}
          <div className="cart-total"><strong>{t.total}</strong><strong className="num">{money(total, lang)}</strong></div>
        </>
      )}
    </Dialog>
  );
}
