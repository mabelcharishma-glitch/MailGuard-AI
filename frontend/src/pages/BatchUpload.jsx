import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  UploadSimple, FileCsv, DownloadSimple, CircleNotch, CheckCircle, X,
} from "@phosphor-icons/react";
import { uploadCsv } from "@/lib/api";

export default function BatchUpload() {
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [summary, setSummary] = useState(null);

  const pick = useCallback((f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) {
      toast.error("Only .csv files are accepted");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      toast.error("File exceeds 5MB limit");
      return;
    }
    setFile(f);
    setSummary(null);
  }, []);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const process = async () => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    try {
      const { blob, batchId, rows, spamCount } = await uploadCsv(file, setProgress);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mailguard_predictions_${batchId?.slice(0, 8) || "out"}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setSummary({ batchId, rows, spamCount });
      toast.success(`Processed ${rows} rows. ${spamCount} flagged as spam.`);
    } catch (e) {
      const msg = e?.response?.data?.detail || "Batch prediction failed";
      toast.error(typeof msg === "string" ? msg : "Batch prediction failed");
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="mb-8">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground border border-border px-2 py-1 rounded-sm">
          MG-02 · Batch
        </span>
        <h1 className="font-display font-black tracking-tight text-4xl sm:text-5xl mt-4">
          Score a CSV in seconds.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl">
          Upload a CSV containing a <code className="font-mono text-foreground">text</code> column
          (or <code className="font-mono text-foreground">email/message/body</code>). We return the
          same CSV with <code className="font-mono text-foreground">predicted_label</code> and
          <code className="font-mono text-foreground"> spam_probability</code> appended.
        </p>
      </div>

      <Card className="border-border rounded-sm">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCsv size={18} />
            <span className="font-display font-bold">CSV upload</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Max 5MB · 10,000 rows
          </span>
        </div>
        <div className="p-6">
          <label
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            data-testid="drop-zone"
            className={`block border-2 border-dashed rounded-sm p-10 text-center cursor-pointer transition-colors ${
              dragOver ? "border-foreground bg-accent" : "border-border hover:border-foreground/40"
            }`}
          >
            <UploadSimple size={40} className="mx-auto mb-4 text-muted-foreground" />
            <div className="font-display font-bold">Drop your CSV here</div>
            <div className="font-mono text-xs text-muted-foreground mt-1">or click to browse</div>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => pick(e.target.files?.[0])}
              className="hidden"
              data-testid="file-input"
            />
          </label>

          {file && (
            <div className="mt-4 flex items-center justify-between border border-border rounded-sm p-4">
              <div className="flex items-center gap-3">
                <FileCsv size={22} weight="fill" />
                <div>
                  <div className="font-mono text-sm" data-testid="file-name">{file.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setFile(null); setSummary(null); }}
                data-testid="remove-file"
                className="rounded-sm"
              >
                <X size={16} />
              </Button>
            </div>
          )}

          {uploading && (
            <div className="mt-4">
              <div className="flex items-center justify-between font-mono text-xs mb-2">
                <span className="uppercase tracking-widest text-muted-foreground">Uploading & scoring</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-2 rounded-sm" />
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <Button
              onClick={process}
              disabled={!file || uploading}
              data-testid="process-btn"
              className="rounded-sm h-10 px-5"
            >
              {uploading ? (
                <><CircleNotch size={16} className="animate-spin mr-2" /> Processing…</>
              ) : (
                <><DownloadSimple size={16} className="mr-2" weight="bold" /> Score & Download</>
              )}
            </Button>
          </div>

          {summary && (
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="border border-border rounded-sm p-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Rows</div>
                <div className="font-display font-black text-2xl mt-1" data-testid="summary-rows">{summary.rows}</div>
              </div>
              <div className="border border-border rounded-sm p-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Spam</div>
                <div className="font-display font-black text-2xl mt-1 text-destructive" data-testid="summary-spam">{summary.spamCount}</div>
              </div>
              <div className="border border-border rounded-sm p-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Ham</div>
                <div className="font-display font-black text-2xl mt-1 text-success" data-testid="summary-ham">{summary.rows - summary.spamCount}</div>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card className="border-border rounded-sm mt-6">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle size={16} className="text-success" weight="fill" />
            <span className="font-display font-bold">Expected CSV format</span>
          </div>
          <pre className="font-mono text-xs bg-secondary p-4 rounded-sm overflow-x-auto">
{`text,label
"Congrats! You won a free iPhone...",spam
"Please review the attached Q4 report",ham
"URGENT: Verify your account...",spam`}
          </pre>
          <p className="font-mono text-xs text-muted-foreground mt-3">
            The <code className="text-foreground">label</code> column is optional and ignored — we only need <code className="text-foreground">text</code>.
          </p>
        </div>
      </Card>
    </div>
  );
}
