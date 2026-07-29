import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ShieldCheck, Warning, Sparkle, PaperPlaneRight, Flag, ArrowClockwise,
  Envelope, CircleNotch,
} from "@phosphor-icons/react";
import LimeHighlight from "@/components/LimeHighlight";
import { predictText, sendFeedback, seedDemo } from "@/lib/api";

const SAMPLES = [
  {
    label: "Corporate ham",
    text: "Hi Sarah, just circling back on the Q4 pipeline forecast. Would love your review before we present to the risk committee on Thursday. Thanks!",
  },
  {
    label: "Prize scam",
    text: "CONGRATULATIONS! You have won a FREE iPhone 15! Click http://claim-prize.example.com within 24 hours to claim your reward before it expires!",
  },
  {
    label: "Phishing",
    text: "URGENT: Your PayPal account has been LIMITED. Please log in immediately to restore access: http://paypal-verify.example.com and confirm your password.",
  },
];

export default function Detector() {
  const [text, setText] = useState(SAMPLES[0].text);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [flagging, setFlagging] = useState(false);

  useEffect(() => {
    // Seed demo predictions once (idempotent server-side)
    seedDemo().catch(() => {});
  }, []);

  const check = async () => {
    if (!text.trim()) {
      toast.error("Enter some text first");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const r = await predictText(text);
      setResult(r);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Prediction failed");
    } finally {
      setLoading(false);
    }
  };

  const flag = async () => {
    if (!result) return;
    setFlagging(true);
    const correct = result.label === "spam" ? "ham" : "spam";
    try {
      await sendFeedback(result.id, correct);
      toast.success(`Feedback saved. Correct label: ${correct.toUpperCase()}`);
    } catch (e) {
      toast.error("Feedback failed");
    } finally {
      setFlagging(false);
    }
  };

  const clear = () => {
    setText("");
    setResult(null);
  };

  const spamPct = result ? Math.round(result.spam_probability * 100) : 0;
  const isSpam = result?.label === "spam";

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {/* Hero */}
      <section className="relative mb-10 border border-border rounded-sm bg-card overflow-hidden">
        <div className="absolute inset-0 grid-bg grid-bg-fade pointer-events-none" />
        <div className="relative p-8 md:p-12">
          <div className="flex items-center gap-2 mb-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground border border-border px-2 py-1 rounded-sm">
              MG-01 · Detector
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-success">● Model online</span>
          </div>
          <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl lg:text-6xl leading-[0.95]">
            Real-time spam<br />
            <span className="text-muted-foreground">detection with explainability.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base text-muted-foreground leading-relaxed">
            TF-IDF + Multinomial Naive Bayes trained on an Enron-style corpus. Every prediction ships with
            per-word LIME attributions, so you can see <em>why</em> — not just <em>what</em>.
          </p>
        </div>
      </section>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Input column */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="border-border rounded-sm">
            <div className="p-6 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Envelope size={18} weight="regular" />
                <span className="font-display font-bold">Paste an email</span>
              </div>
              <span className="font-mono text-xs text-muted-foreground" data-testid="char-count">
                {text.length} chars
              </span>
            </div>
            <div className="p-6">
              <Textarea
                data-testid="email-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the email body here..."
                className="min-h-[220px] font-mono text-sm resize-y rounded-sm border-border focus-visible:ring-1 focus-visible:ring-ring"
              />
              <div className="flex flex-wrap items-center gap-2 mt-4">
                <Button
                  data-testid="check-btn"
                  onClick={check}
                  disabled={loading || !text.trim()}
                  className="rounded-sm font-medium h-10 px-5"
                >
                  {loading ? (
                    <><CircleNotch size={16} className="animate-spin mr-2" /> Analyzing…</>
                  ) : (
                    <><PaperPlaneRight size={16} weight="fill" className="mr-2" /> Check</>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={clear}
                  data-testid="clear-btn"
                  className="rounded-sm h-10"
                >
                  Clear
                </Button>
                <div className="flex-1" />
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                  <Sparkle size={12} /> Samples:
                </div>
                {SAMPLES.map((s, i) => (
                  <Button
                    key={i}
                    variant="ghost"
                    size="sm"
                    className="rounded-sm h-8 text-xs font-mono"
                    onClick={() => { setText(s.text); setResult(null); }}
                    data-testid={`sample-${i}`}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-border rounded-sm" data-testid="explanation-card">
                <div className="p-6 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkle size={18} weight="fill" className="text-primary" />
                    <span className="font-display font-bold">LIME word attributions</span>
                  </div>
                  <div className="flex gap-3 font-mono text-[10px] uppercase tracking-widest">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-destructive/20 border border-destructive"></span> pushes spam</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-success/20 border border-success"></span> pushes ham</span>
                  </div>
                </div>
                <div className="p-6">
                  <LimeHighlight text={text} explanations={result.explanations} />
                </div>
              </Card>
            </motion.div>
          )}
        </div>

        {/* Result column */}
        <div className="lg:col-span-2">
          <Card className="border-border rounded-sm sticky top-24" data-testid="result-card">
            <div className="p-6 border-b border-border">
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Verdict
              </div>
              <div className="mt-2 flex items-center gap-3">
                {result ? (
                  isSpam ? (
                    <>
                      <div className="w-11 h-11 rounded-sm bg-destructive/10 text-destructive flex items-center justify-center">
                        <Warning size={22} weight="fill" />
                      </div>
                      <div>
                        <div className="font-display font-black text-3xl text-destructive uppercase" data-testid="verdict-label">Spam</div>
                        <div className="font-mono text-xs text-muted-foreground">flagged as unsafe</div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-11 h-11 rounded-sm bg-success/10 text-success flex items-center justify-center">
                        <ShieldCheck size={22} weight="fill" />
                      </div>
                      <div>
                        <div className="font-display font-black text-3xl text-success uppercase" data-testid="verdict-label">Ham</div>
                        <div className="font-mono text-xs text-muted-foreground">looks legitimate</div>
                      </div>
                    </>
                  )
                ) : (
                  <div className="text-muted-foreground font-mono text-sm py-2">
                    {loading ? "Analyzing…" : "Awaiting input"}
                  </div>
                )}
              </div>
            </div>

            {result && (
              <div className="p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between font-mono text-xs mb-2">
                    <span className="uppercase tracking-widest text-muted-foreground">Spam probability</span>
                    <span data-testid="spam-probability" className={`font-semibold ${isSpam ? "text-destructive" : "text-success"}`}>
                      {spamPct}%
                    </span>
                  </div>
                  <Progress value={spamPct} className="h-2 rounded-sm" />
                </div>

                <div>
                  <div className="flex items-center justify-between font-mono text-xs mb-2">
                    <span className="uppercase tracking-widest text-muted-foreground">Confidence</span>
                    <span data-testid="confidence-score" className="font-semibold">{Math.round(result.confidence * 100)}%</span>
                  </div>
                  <Progress value={Math.round(result.confidence * 100)} className="h-2 rounded-sm" />
                </div>

                <div>
                  <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
                    Top contributing terms
                  </div>
                  <div className="flex flex-wrap gap-1.5" data-testid="top-terms">
                    {(result.explanations || []).slice(0, 6).map((e, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className={`font-mono text-[11px] rounded-sm ${
                          e.weight > 0 ? "text-destructive border-destructive/40 bg-destructive/5" : "text-success border-success/40 bg-success/5"
                        }`}
                      >
                        {e.word} <span className="opacity-60 ml-1">{e.weight > 0 ? "+" : ""}{e.weight.toFixed(2)}</span>
                      </Badge>
                    ))}
                    {(!result.explanations || result.explanations.length === 0) && (
                      <span className="text-xs text-muted-foreground">No strong attributions</span>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-border">
                  <Button
                    variant="outline"
                    onClick={flag}
                    disabled={flagging}
                    data-testid="flag-btn"
                    className="w-full rounded-sm h-10"
                  >
                    {flagging ? <CircleNotch size={16} className="animate-spin mr-2" /> : <Flag size={16} className="mr-2" />}
                    Flag as wrong ({(isSpam ? "ham" : "spam").toUpperCase()})
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
