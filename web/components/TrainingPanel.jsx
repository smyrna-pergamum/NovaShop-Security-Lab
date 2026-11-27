// Right-hand training assistant (spec 4.2): progress map, mission card,
// tiered hints, reset, score and timer.
import React from 'react';
import {Icon} from './Icon.jsx';
import {useApp} from '../lib/context.js';

function StepMap({lessons, completed, onOpen}) {
  const {t} = useApp();
  return (
    <ol className="steps">
      {lessons.map((lesson, i) => {
        const status = i < completed ? 'done' : i === completed ? 'current' : 'locked';
        return (
          <li key={i} className={status}>
            <button disabled={i > completed} onClick={() => onOpen(i)}>
              <span className="step-number">{i < completed ? <Icon name="check" size={16} /> : i > completed ? <Icon name="lock" size={14} /> : i + 1}</span>
              <span className="step-text"><strong>{lesson.title}</strong><small>{i < completed ? t.complete : i > completed ? t.locked : lesson.topic}</small></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function TrainingPanel() {
  const {t, lessons, state, mode, request, setState, elapsed, formatTime,
    flag, setFlag, flagError, setFlagError, verifyFlag, busy, openDefense, openStep, openReset, downloadRecord} = useApp();
  const index = Math.min(state.completed, lessons.length - 1);
  const lesson = lessons[index];
  const hintsUsed = state.hints[index] || 0;
  const done = state.completed >= lessons.length;

  async function hint() {
    const r = await request('/lab/hint', {});
    if (r.status === 200) setState(r.data);
    else setFlagError(r.data.error);
  }

  return (
    <aside className="learning-panel" aria-label={t.training}>
      <div className="companion-head">
        <span className="companion-icon"><Icon name="shield" size={22} /></span>
        <div><h2>{t.training}</h2><span className="mode-chip">{mode === 'demo' ? t.safeDemo : t.dockerMode}</span></div>
      </div>

      <div className="progress-meta"><strong>{t.progress}</strong><span>{state.completed}/{lessons.length}</span></div>
      <progress max={lessons.length} value={state.completed} aria-label={t.progress} />
      <StepMap lessons={lessons} completed={state.completed} onOpen={i => (i < state.completed ? openDefense(i) : openStep(i))} />

      {done ? (
        <div className="completion">
          <Icon name="shield" size={40} />
          <h2>{t.finishTitle}</h2>
          <p>{t.finishSub}</p>
          <button className="primary" onClick={downloadRecord}>{t.certificate}</button>
          <button className="secondary" onClick={openReset}>{t.restart}</button>
        </div>
      ) : (
        <>
          <div className="mission">
            <div className="mission-label"><Icon name="flag" size={16} /> {t.objective} <span>{index + 1}/{lessons.length}</span></div>
            <h3>{lesson.title}</h3>
            <p>{lesson.mission}</p>
            <button className="text-button" onClick={() => openStep(index)}><Icon name="terminal" size={16} /> {t.openWorkspace}</button>
          </div>

          <div className="hint-section">
            <button className="hint-button" onClick={hint} disabled={busy || hintsUsed >= 3}><Icon name="book" size={16} /> {t.hint} <span>{hintsUsed}/3</span></button>
            <small>{t.hintCost}</small>
            {lesson.hints.slice(0, hintsUsed).map((h, i) => (
              <div className="hint-content" key={i}>
                <strong>{t.hintLevel} {i + 1}</strong>
                <p>{h}</p>
                {i === 2 && <pre className="payload">{lesson.payload}</pre>}
              </div>
            ))}
          </div>

          <form className="flag-form" onSubmit={verifyFlag}>
            <label htmlFor="flag-entry">{t.flag}</label>
            <input id="flag-entry" value={flag} onChange={e => setFlag(e.target.value)} placeholder={t.flagPlaceholder} autoComplete="off" spellCheck="false" required />
            <button className="primary" disabled={busy}>{t.verify} <Icon name="check" size={16} /></button>
            {flagError && <p className="error-text" role="alert">{t[flagError] || t.error}</p>}
          </form>
        </>
      )}

      <div className="lab-stats">
        <div><span>{t.score}</span><strong className="num">{state.score}<small>/500</small></strong></div>
        <div><span>{t.time}</span><strong className="num">{formatTime(elapsed)}</strong></div>
      </div>
      <button className="reset-button" onClick={openReset}><Icon name="reset" size={16} /> {t.reset}</button>
      <small className="idle-note">{t.idle}</small>
    </aside>
  );
}
