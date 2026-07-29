import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brain, Lightning, Scales, Target, GraduationCap, RocketLaunch } from "@phosphor-icons/react";
import { fetchMetrics } from "@/lib/api";

const MODEL_NAMES = {
  naive_bayes: "Naive Bayes",
  logistic_regression: "Logistic Regression",
  linear_svm: "Linear SVM",
};

export default function ModelInsights() {
  const [metrics, setMetrics] = useState(null);

  useEffect(() => { fetchMetrics().then(setMetrics).catch(() => {}); }, []);

  const sections = [
    {
      icon: GraduationCap,
      title: "Why Naive Bayes is the natural baseline",
      body: (
        <>
          Multinomial Naive Bayes assumes conditional independence between words given the class label —
          which we know is <em>technically false</em> for language (words co-occur constantly). Despite that,
          it works remarkably well on word-frequency data because spam and ham differ so heavily in{" "}
          <em>vocabulary distribution</em> that even naive independence assumptions capture the signal.
          It's also fast to train, easy to interpret (per-word likelihoods), and needs very little data —
          which is exactly what you want as a baseline before reaching for anything heavier.
        </>
      ),
    },
    {
      icon: Scales,
      title: "Precision &gt; accuracy for spam detection",
      body: (
        <>
          Accuracy is a misleading metric here. Consider the cost of the two error types: a{" "}
          <b className="text-destructive">false positive</b> (real email flagged as spam) means a user misses
          an invoice, an interview invite, or a client message — often unrecoverable damage. A{" "}
          <b className="text-muted-foreground">false negative</b> (spam that slips through) is annoying but cheap:
          the user deletes it. So <b>precision</b> matters more than recall. In practice, we'd tune the
          classification threshold above 0.5 — e.g., only flag as spam if <span className="font-mono">P(spam) &gt; 0.7</span> —
          to prefer under-flagging over over-flagging.
        </>
      ),
    },
    {
      icon: Target,
      title: "What changes between the three models",
      body: (
        <>
          <b>Naive Bayes</b> treats every word independently, so a single strong spam word (e.g. "viagra")
          can dominate the prediction. <b>Logistic Regression</b> learns weights <em>jointly</em> — it
          handles correlated features (e.g. "free" + "click" + "urgent" appearing together) more gracefully
          and typically produces better-calibrated probabilities. <b>Linear SVM</b> finds a maximum-margin
          decision boundary; it tends to be more robust on borderline emails (mixed signals like a
          promotional-sounding real newsletter) because it optimizes the boundary, not likelihoods.
          Empirically on this Enron-style corpus all three are very close — but LogReg and SVM edge out
          on tricky, borderline cases.
        </>
      ),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="mb-10">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground border border-border px-2 py-1 rounded-sm">
          MG-05 · Insights
        </span>
        <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl mt-4">
          The interview writeup.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl leading-relaxed">
          A plain-language explanation of the modeling choices and tradeoffs — written to be read once,
          then paraphrased out loud in an interview.
        </p>
      </div>

      {/* Comparison table */}
      {metrics && (
        <Card className="border-border rounded-sm mb-10 overflow-hidden" data-testid="comparison-card">
          <div className="p-6 border-b border-border flex items-center gap-2">
            <Lightning size={18} weight="fill" />
            <span className="font-display font-bold">Head-to-head</span>
            <Badge variant="secondary" className="ml-2 rounded-sm font-mono text-[10px]">
              Winner: {MODEL_NAMES[metrics.best_model]}
            </Badge>
          </div>
          <div className="p-0">
            <table className="w-full font-mono text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-4 uppercase text-[10px] tracking-widest text-muted-foreground">Model</th>
                  <th className="text-right p-4 uppercase text-[10px] tracking-widest text-muted-foreground">Acc</th>
                  <th className="text-right p-4 uppercase text-[10px] tracking-widest text-muted-foreground">Prec</th>
                  <th className="text-right p-4 uppercase text-[10px] tracking-widest text-muted-foreground">Rec</th>
                  <th className="text-right p-4 uppercase text-[10px] tracking-widest text-muted-foreground">F1</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(metrics.models).map(([k, v]) => (
                  <tr key={k} className={`border-b border-border last:border-0 ${k === metrics.best_model ? "bg-accent/40" : ""}`}>
                    <td className="p-4 font-sans">{MODEL_NAMES[k]}{k === metrics.best_model && <Badge className="ml-2 rounded-sm bg-foreground text-background font-mono text-[10px]">best</Badge>}</td>
                    <td className="p-4 text-right">{(v.accuracy * 100).toFixed(1)}%</td>
                    <td className="p-4 text-right">{(v.precision * 100).toFixed(1)}%</td>
                    <td className="p-4 text-right">{(v.recall * 100).toFixed(1)}%</td>
                    <td className="p-4 text-right font-semibold">{(v.f1 * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Sections */}
      <div className="space-y-5">
        {sections.map((s, i) => (
          <Card key={i} className="border-border rounded-sm">
            <div className="p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 shrink-0 rounded-sm bg-foreground text-background flex items-center justify-center">
                  <s.icon size={20} weight="regular" />
                </div>
                <div>
                  <h3 className="font-display font-black text-xl mb-3 tracking-tight">{s.title}</h3>
                  <p className="text-base leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </div>
            </div>
          </Card>
        ))}

        {metrics?.disagreement_example && (
          <Card className="border-border rounded-sm">
            <div className="p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 shrink-0 rounded-sm bg-foreground text-background flex items-center justify-center">
                  <Brain size={20} weight="regular" />
                </div>
                <div className="w-full">
                  <h3 className="font-display font-black text-xl mb-3 tracking-tight">
                    One email the models disagreed on
                  </h3>
                  <pre className="font-mono text-sm bg-secondary p-4 rounded-sm whitespace-pre-wrap break-words leading-6" data-testid="disagreement-text">
                    {metrics.disagreement_example.text}
                  </pre>
                  <div className="flex flex-wrap gap-3 mt-4 font-mono text-xs">
                    <span className="text-muted-foreground uppercase tracking-widest">True label:</span>
                    <Badge className="rounded-sm font-mono">{metrics.disagreement_example.true_label === 1 ? "SPAM" : "HAM"}</Badge>
                    {Object.entries(metrics.disagreement_example.predictions).map(([k, v]) => (
                      <span key={k} className="flex items-center gap-1.5">
                        <span className="text-muted-foreground uppercase tracking-widest">{MODEL_NAMES[k]}:</span>
                        <Badge variant="outline" className={`rounded-sm font-mono ${v === 1 ? "text-destructive border-destructive/40" : "text-success border-success/40"}`}>
                          {v === 1 ? "SPAM" : "HAM"}
                        </Badge>
                      </span>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
                    On borderline emails like this — mixed vocabulary, some spammy signals but plausible
                    real content — Naive Bayes tends to over-index on a few strong tokens while SVM/LogReg
                    weigh the full context. This is exactly the failure mode that shows up in production
                    inbox filters.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        )}

        <Card className="border-border rounded-sm">
          <div className="p-8">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 shrink-0 rounded-sm bg-foreground text-background flex items-center justify-center">
                <RocketLaunch size={20} weight="regular" />
              </div>
              <div>
                <h3 className="font-display font-black text-xl mb-3 tracking-tight">
                  If I had more time / data
                </h3>
                <p className="text-base leading-relaxed text-muted-foreground">
                  A transformer like DistilBERT fine-tuned on the same dataset would capture word order,
                  negation, and semantic similarity ("winner" ≈ "champion") — none of which TF-IDF sees.
                  It would also handle adversarial obfuscation (V!agra, w1n) far better. The catch: 100–1000×
                  the training compute, roughly 20× the inference latency, and a much larger deployment
                  footprint. For a well-separated corpus like Enron with clear vocabulary shift between
                  classes, TF-IDF + a linear classifier is the correct <em>engineering</em> choice — same
                  precision at a fraction of the cost, and you can explain every decision to a user with
                  LIME.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
