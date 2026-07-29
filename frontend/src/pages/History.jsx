import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClockCounterClockwise, ArrowClockwise, Flag, CircleNotch } from "@phosphor-icons/react";
import { toast } from "sonner";
import { fetchHistory, sendFeedback } from "@/lib/api";

export default function History() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flaggingId, setFlaggingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchHistory(100);
      setItems(data);
    } catch (e) {
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const flag = async (row) => {
    setFlaggingId(row.id);
    const correct = row.label === "spam" ? "ham" : "spam";
    try {
      await sendFeedback(row.id, correct);
      toast.success(`Feedback saved (${correct.toUpperCase()})`);
      await load();
    } catch (e) {
      toast.error("Feedback failed");
    } finally {
      setFlaggingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex items-start justify-between mb-8">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground border border-border px-2 py-1 rounded-sm">
            MG-04 · History
          </span>
          <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl mt-4">
            Prediction log.
          </h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">
            Every prediction is persisted. Flag wrong ones to build a feedback dataset for retraining.
          </p>
        </div>
        <Button variant="outline" onClick={load} className="rounded-sm h-10" data-testid="refresh-history">
          <ArrowClockwise size={16} className="mr-2" /> Refresh
        </Button>
      </div>

      <Card className="border-border rounded-sm overflow-hidden">
        <div className="p-6 border-b border-border flex items-center gap-2">
          <ClockCounterClockwise size={18} />
          <span className="font-display font-bold">Recent predictions</span>
          <Badge variant="secondary" className="ml-2 rounded-sm font-mono text-[10px]" data-testid="history-count">
            {items.length}
          </Badge>
        </div>
        {loading ? (
          <div className="p-16 text-center text-muted-foreground font-mono">
            <CircleNotch size={22} className="animate-spin mx-auto mb-3" />
            Loading…
          </div>
        ) : items.length === 0 ? (
          <div className="p-16 text-center text-muted-foreground font-mono text-sm">
            No predictions yet. Head to the Detector page to run one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table data-testid="history-table">
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest">Time (UTC)</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest">Snippet</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest">Label</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-right">Confidence</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest">Source</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.id} className="border-border hover:bg-accent/40" data-testid={`row-${row.id}`}>
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {row.timestamp?.replace("T", " ").slice(0, 19)}
                    </TableCell>
                    <TableCell className="max-w-md truncate font-mono text-sm" title={row.text_snippet}>
                      {row.text_snippet}
                    </TableCell>
                    <TableCell>
                      {row.label === "spam" ? (
                        <Badge className="rounded-sm bg-destructive/15 text-destructive border border-destructive/30 hover:bg-destructive/20 font-mono text-[11px]">SPAM</Badge>
                      ) : (
                        <Badge className="rounded-sm bg-success/15 text-success border border-success/30 hover:bg-success/20 font-mono text-[11px]">HAM</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {Math.round(row.confidence * 100)}%
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        {row.source}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {row.flagged ? (
                        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">flagged</span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => flag(row)}
                          disabled={flaggingId === row.id}
                          data-testid={`flag-${row.id}`}
                          className="rounded-sm h-8"
                        >
                          {flaggingId === row.id ? <CircleNotch size={12} className="animate-spin mr-1" /> : <Flag size={12} className="mr-1" />}
                          Flag
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
