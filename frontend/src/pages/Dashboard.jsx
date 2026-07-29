import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, PieChart, Pie, Cell,
} from "recharts";
import { ChartBar, ChartPieSlice, ChartLine, ArrowClockwise, CircleNotch, Trophy } from "@phosphor-icons/react";
import { toast } from "sonner";
import { fetchMetrics, fetchStats, retrainModel } from "@/lib/api";

const MODEL_NAMES = {
  naive_bayes: "Naive Bayes",
  logistic_regression: "Logistic Reg.",
  linear_svm: "Linear SVM",
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [stats, setStats] = useState(null);
  const [retraining, setRetraining] = useState(false);

  const load = async () => {
    try {
      const [m, s] = await Promise.all([fetchMetrics(), fetchStats()]);
      setMetrics(m);
      setStats(s);
    } catch (e) {
      toast.error("Failed to load dashboard data");
    }
  };

  useEffect(() => { load(); }, []);

  const retrain = async () => {
    setRetraining(true);
    try {
      const r = await retrainModel(true);
      toast.success(`Retrained with ${r.n_feedback_used} feedback samples`);
      await load();
    } catch (e) {
      toast.error("Retrain failed");
    } finally {
      setRetraining(false);
    }
  };

  if (!metrics || !stats) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-20 text-center text-muted-foreground font-mono">
        <CircleNotch size={24} className="animate-spin mx-auto mb-3" />
        Loading dashboard…
      </div>
    );
  }

  const modelRows = Object.entries(metrics.models).map(([k, v]) => ({
    name: MODEL_NAMES[k] || k,
    key: k,
    accuracy: +(v.accuracy * 100).toFixed(2),
    precision: +(v.precision * 100).toFixed(2),
    recall: +(v.recall * 100).toFixed(2),
    f1: +(v.f1 * 100).toFixed(2),
  }));

  const bestKey = metrics.best_model;
  const bestMetrics = metrics.models[bestKey];
  const cm = bestMetrics.confusion_matrix; // [[TN,FP],[FN,TP]]

  const pieData = [
    { name: "Spam", value: stats.spam_count, color: "hsl(var(--destructive))" },
    { name: "Ham", value: stats.ham_count, color: "hsl(var(--success))" },
  ];

  const dailyData = (stats.daily || []).map((d) => ({
    day: d.day.slice(5),
    spam: d.spam || 0,
    ham: d.ham || 0,
  }));

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-8">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground border border-border px-2 py-1 rounded-sm">
            MG-03 · Dashboard
          </span>
          <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl mt-4">
            Model performance.
          </h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            Trained on {metrics.n_train} samples · Evaluated on {metrics.n_test} · Vocab {metrics.vocab_size.toLocaleString()}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={retrain}
          disabled={retraining}
          data-testid="retrain-btn"
          className="rounded-sm h-10"
        >
          {retraining ? <CircleNotch size={16} className="animate-spin mr-2" /> : <ArrowClockwise size={16} className="mr-2" />}
          Retrain with feedback
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Best model", value: MODEL_NAMES[bestKey] || bestKey, testId: "stat-best" },
          { label: "F1 score", value: `${(bestMetrics.f1 * 100).toFixed(1)}%`, testId: "stat-f1" },
          { label: "Predictions", value: stats.total_predictions.toLocaleString(), testId: "stat-total" },
          { label: "Flagged", value: stats.flagged_count.toLocaleString(), testId: "stat-flagged" },
        ].map((s) => (
          <Card key={s.label} className="border-border rounded-sm p-5" data-testid={s.testId}>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {s.label}
            </div>
            <div className="font-display font-black text-2xl md:text-3xl mt-2 tracking-tight">
              {s.value}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Model comparison bar chart */}
        <Card className="border-border rounded-sm lg:col-span-2">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChartBar size={18} />
              <span className="font-display font-bold">Model comparison</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              higher is better
            </span>
          </div>
          <div className="p-4 h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelRows} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontFamily: "IBM Plex Mono", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontFamily: "IBM Plex Mono", fontSize: 11 }} />
                <Bar dataKey="accuracy" fill="hsl(var(--chart-3))" radius={[2, 2, 0, 0]} />
                <Bar dataKey="precision" fill="hsl(var(--chart-2))" radius={[2, 2, 0, 0]} />
                <Bar dataKey="recall" fill="hsl(var(--chart-4))" radius={[2, 2, 0, 0]} />
                <Bar dataKey="f1" fill="hsl(var(--chart-1))" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Spam vs Ham pie */}
        <Card className="border-border rounded-sm">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChartPieSlice size={18} />
              <span className="font-display font-bold">Spam / Ham</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">all time</span>
          </div>
          <div className="p-4 h-[320px] flex items-center justify-center">
            {stats.total_predictions === 0 ? (
              <div className="font-mono text-sm text-muted-foreground">No predictions yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                    {pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontFamily: "IBM Plex Mono", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontFamily: "IBM Plex Mono", fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Daily line chart */}
        <Card className="border-border rounded-sm lg:col-span-2">
          <div className="p-6 border-b border-border flex items-center gap-2">
            <ChartLine size={18} />
            <span className="font-display font-bold">Predictions over time</span>
          </div>
          <div className="p-4 h-[280px]">
            {dailyData.length === 0 ? (
              <div className="h-full flex items-center justify-center font-mono text-sm text-muted-foreground">
                Run some predictions to see the timeline
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyData} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontFamily: "IBM Plex Mono", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontFamily: "IBM Plex Mono", fontSize: 11 }} />
                  <Line type="monotone" dataKey="spam" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="ham" stroke="hsl(var(--success))" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Confusion matrix */}
        <Card className="border-border rounded-sm">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy size={18} weight="fill" />
              <span className="font-display font-bold">Confusion matrix</span>
            </div>
            <Badge className="rounded-sm font-mono text-[10px]" variant="secondary">
              {MODEL_NAMES[bestKey]}
            </Badge>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-3 gap-0 font-mono text-xs">
              <div />
              <div className="text-center text-muted-foreground pb-2 uppercase tracking-widest text-[10px]">Pred Ham</div>
              <div className="text-center text-muted-foreground pb-2 uppercase tracking-widest text-[10px]">Pred Spam</div>

              <div className="flex items-center justify-end pr-3 text-muted-foreground uppercase tracking-widest text-[10px]">Ham</div>
              <div className="border border-border rounded-sm py-6 text-center bg-success/10 text-success font-display font-black text-2xl" data-testid="cm-tn">{cm[0][0]}</div>
              <div className="border border-border rounded-sm py-6 text-center font-display font-black text-2xl text-destructive/70" data-testid="cm-fp">{cm[0][1]}</div>

              <div className="flex items-center justify-end pr-3 text-muted-foreground uppercase tracking-widest text-[10px] pt-2">Spam</div>
              <div className="border border-border rounded-sm py-6 text-center font-display font-black text-2xl text-destructive/70 mt-2" data-testid="cm-fn">{cm[1][0]}</div>
              <div className="border border-border rounded-sm py-6 text-center bg-destructive/10 text-destructive font-display font-black text-2xl mt-2" data-testid="cm-tp">{cm[1][1]}</div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 text-[11px] font-mono text-muted-foreground">
              <div>TN: True Ham</div>
              <div>FP: False alarm</div>
              <div>FN: Missed spam</div>
              <div>TP: True Spam</div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
