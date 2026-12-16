import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { AnalysisResult, Resume } from "@resume-lab/shared";
import { api } from "../api";

export function AnalysePage() {
  const { id } = useParams<{ id: string }>();
  const [resume, setResume] = useState<Resume | null>(null);
  const [jd, setJd] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{
      id: string;
      resumeId: string;
      jobDescription: string;
      result: AnalysisResult;
      createdAt: string;
    }>
  >([]);

  useEffect(() => {
    if (!id) return;
    void api.getResume(id).then(setResume);
    void api.listAnalyses().then(setHistory);
  }, [id]);

  async function run() {
    if (!id || jd.length < 20) return;
    const { id: aid, result: r } = await api.analyse(id, jd);
    setAnalysisId(aid);
    setResult(r);
    setHistory(await api.listAnalyses());
  }

  return (
    <div className="grid-2">
      <div className="card">
        <h1 style={{ fontFamily: "var(--serif)" }}>Analyse against role</h1>
        <p className="hint">CV: {resume?.title ?? "…"}</p>
        <div className="field">
          <label>Job description</label>
          <textarea value={jd} onChange={(e) => setJd(e.target.value)} rows={12} />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void run()}>
          Score CV
        </button>

        <h3>History</h3>
        <ul className="section-list">
          {history
            .filter((h) => h.resumeId === id)
            .map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setResult(h.result);
                    setAnalysisId(h.id);
                  }}
                >
                  {h.result.score}/100
                </button>
                <span className="hint">{new Date(h.createdAt).toLocaleString("en-GB")}</span>
              </li>
            ))}
        </ul>
      </div>

      {result ? (
        <div className="card">
          <p className="score-ring">{result.score}</p>
          <p className="hint">Match score (stub/Groq-enhanced pipeline)</p>
          <h3>Matched keywords</h3>
          <p>
            {result.matchedKeywords.map((k) => (
              <span key={k} className="tag">
                {k}
              </span>
            ))}
          </p>
          <h3>Missing keywords</h3>
          <p>
            {result.missingKeywords.map((k) => (
              <span key={k} className="tag">
                {k}
              </span>
            ))}
          </p>
          <h3>Strengths</h3>
          <ul>
            {result.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <h3>Gaps</h3>
          <ul>
            {result.gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <h3>Suggested bullet rewrites</h3>
          {result.bulletSuggestions.map((b, i) => (
            <div key={i} className="card" style={{ marginTop: "0.5rem" }}>
              <p className="hint">Original: {b.original}</p>
              <p>{b.suggested}</p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!analysisId}
                onClick={async () => {
                  if (!analysisId) return;
                  await api.applySuggestion(analysisId, {
                    sectionId: b.sectionId,
                    bulletIndex: b.bulletIndex,
                    suggested: b.suggested,
                  });
                  alert("Applied — snapshot saved on server.");
                }}
              >
                Apply suggestion
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}