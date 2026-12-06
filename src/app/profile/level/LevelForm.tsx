"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { RECALCULATED_METHODS, SELF_LEVELS, resolveLevel } from "@/lib/profile-options";
import { dict, type Lang } from "@/lib/i18n";
import LinkPending from "@/components/LinkPending";
import RequiredLabel from "@/components/RequiredLabel";
import Spinner from "@/components/Spinner";
import { optimizeImageUpload } from "@/lib/image-optimization";

const UNKNOWN = "UNKNOWN";
const MAX_BYTES = 10 * 1024 * 1024;

export default function LevelForm({
  playerId,
  answered,
  selfLevel,
  hasEvidence,
  suggested,
  levelMethod,
  lang,
}: {
  playerId: string;
  answered: boolean;
  selfLevel: number | null;
  hasEvidence: boolean;
  /** Level suggested from the skill answers. */
  suggested: number;
  /** How the current level was set. */
  levelMethod: string | null;
  lang: Lang;
}) {
  const t = dict(lang);
  const tx = t.profile;
  const router = useRouter();
  const [level, setLevel] = useState(answered ? (selfLevel === null ? UNKNOWN : selfLevel.toFixed(1)) : "");
  const [evidence, setEvidence] = useState<"none" | "upload">(hasEvidence ? "upload" : "none");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!level) return setError(tx.errLevel);
    const isUnknown = level === UNKNOWN;
    if (!isUnknown && evidence === "upload" && !file && !hasEvidence) return setError(tx.errEvidence);
    if (file && (!file.type.startsWith("image/") || file.size > MAX_BYTES)) return setError(tx.errPhoto);
    setBusy(true);
    setError(null);
    try {
      const self = level === UNKNOWN ? null : Number(level);
      const withEvidence = !isUnknown && evidence === "upload";
      const selfChanged = self !== selfLevel;
      const evidenceChoiceChanged = withEvidence !== hasEvidence;
      const shouldSave = selfChanged || evidenceChoiceChanged || Boolean(file);

      if (shouldSave) {
        const db = createClient();
        const update: Record<string, unknown> = {
          self_level: self,
          updated_at: new Date().toISOString(),
        };
        if (selfChanged) update.self_level_answered_at = new Date().toISOString();
        if (isUnknown || evidence === "none") update.level_evidence_path = null;
        if (!isUnknown && evidence === "upload" && file) {
          const path = `${playerId}/level-evidence-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const optimizedFile = await optimizeImageUpload(file, "evidence");
          const optimizedPath = `${playerId}/level-evidence-${Date.now()}-${optimizedFile.name}`;
          const up = await db.storage.from("profile-photos").upload(optimizedPath, optimizedFile, { upsert: true, cacheControl: "86400" });
          if (up.error) throw up.error;
          update.level_evidence_path = optimizedPath;
        }
        if ((RECALCULATED_METHODS as readonly (string | null)[]).includes(levelMethod)) {
          const final = resolveLevel(self, withEvidence, suggested);
          const currentFinal = resolveLevel(selfLevel, hasEvidence, suggested);
          if (final.level !== currentFinal.level || final.method !== currentFinal.method) {
            update.level = final.level;
            update.level_method = final.method;
            update.level_assessed_at = new Date().toISOString();
          }
        }
        const { error } = await db.from("players").update(update).eq("player_id", playerId);
        if (error) throw error;
      }
      router.push("/profile/level/result");
    } catch (err) {
      setError(`${tx.levelSaveError} ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>
          <RequiredLabel text={tx.levelQuestion} />
        </span>
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="" disabled>
            {tx.selectLevel}
          </option>
          <option value={UNKNOWN}>{tx.levelUnknown}</option>
          {SELF_LEVELS.map((l) => (
            <option key={l} value={l.toFixed(1)}>
              {l.toFixed(1)}
            </option>
          ))}
        </select>
      </label>

      {level !== UNKNOWN && (
        <>
          <div className="question" style={{ marginTop: 18 }}>
            <b>{tx.evidenceQuestion}</b>
            <div className="opts">
              <label>
                <input type="radio" name="evidence" checked={evidence === "none"} onChange={() => setEvidence("none")} /> {tx.evidenceNone}
              </label>
              <label>
                <input type="radio" name="evidence" checked={evidence === "upload"} onChange={() => setEvidence("upload")} />{" "}
                {tx.evidenceUpload}
              </label>
            </div>
          </div>

          {evidence === "upload" && (
            <label className="field" style={{ marginTop: 12 }}>
              <span>
                <RequiredLabel text={hasEvidence ? tx.evidenceFile.replace(/\s*\*$/, "") : tx.evidenceFile} />
              </span>
              <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              {hasEvidence && <small className="muted">{tx.evidenceOnFile}</small>}
            </label>
          )}
        </>
      )}

      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        <Link className="btn secondary" href="/profile/skill">
          <LinkPending />
          {t.common.back}
        </Link>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? (
            <>
              <Spinner />
              {t.common.saving}
            </>
          ) : (
            tx.levelSubmit
          )}
        </button>
      </div>
    </form>
  );
}
