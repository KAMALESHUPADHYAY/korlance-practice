"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface QuestionRow {
  id: string;
  domainSlug: string;
  domainName: string;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
}

interface DomainCount {
  id: string;
  slug: string;
  name: string;
  questionCount: number;
}

export default function AdminQuestionsPage() {
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [domains, setDomains] = useState<DomainCount[]>([]);
  const [domainSlug, setDomainSlug] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Add/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDomain, setFormDomain] = useState("data-science");
  const [formText, setFormText] = useState("");
  const [formOpts, setFormOpts] = useState(["", "", "", ""]);
  const [formCorrect, setFormCorrect] = useState(0);
  const [formExp, setFormExp] = useState("");
  const [formDiff, setFormDiff] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [formTopic, setFormTopic] = useState("");
  const [saving, setSaving] = useState(false);

  // CSV Import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importDomain, setImportDomain] = useState("data-science");
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const loadQuestions = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({
      domain: domainSlug,
      difficulty,
      search,
      page: String(page),
      limit: "20",
    });
    fetch(`/api/admin/questions?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) {
          setQuestions(d.questions || []);
          setDomains(d.domains || []);
          setTotalPages(d.totalPages || 1);
          setTotal(d.total || 0);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [domainSlug, difficulty, search, page]);

  useEffect(() => {
    const t = setTimeout(loadQuestions, 200);
    return () => clearTimeout(t);
  }, [loadQuestions]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormDomain(domainSlug !== "all" ? domainSlug : domains[0]?.slug || "data-science");
    setFormText("");
    setFormOpts(["", "", "", ""]);
    setFormCorrect(0);
    setFormExp("");
    setFormDiff("Medium");
    setFormTopic("");
    setModalOpen(true);
  };

  const openEditModal = (q: QuestionRow) => {
    setEditingId(q.id);
    setFormDomain(q.domainSlug);
    setFormText(q.questionText);
    setFormOpts([q.options[0] || "", q.options[1] || "", q.options[2] || "", q.options[3] || ""]);
    setFormCorrect(q.correctIndex);
    setFormExp(q.explanation);
    setFormDiff(q.difficulty);
    setFormTopic(q.topic);
    setModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      domainSlug: formDomain,
      questionText: formText,
      options: formOpts,
      correctIndex: formCorrect,
      explanation: formExp,
      difficulty: formDiff,
      topic: formTopic,
    };

    const url = editingId ? `/api/admin/questions/${editingId}` : "/api/admin/questions";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setModalOpen(false);
      loadQuestions();
    } else {
      const err = await res.json();
      alert(err.error || "Failed to save question");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this question permanently?")) return;
    await fetch(`/api/admin/questions/${id}`, { method: "DELETE" });
    loadQuestions();
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus("Parsing CSV...");

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const formatted = rows
        .map((r) => ({
          questionText: String(r.questionText || r.question || "").trim(),
          options: [
            String(r.optionA || r.option1 || "").trim(),
            String(r.optionB || r.option2 || "").trim(),
            String(r.optionC || r.option3 || "").trim(),
            String(r.optionD || r.option4 || "").trim(),
          ] as [string, string, string, string],
          correctIndex: Number(r.correctIndex ?? 0),
          explanation: String(r.explanation || "").trim(),
          difficulty: (["Easy", "Medium", "Hard"].includes(String(r.difficulty))
            ? String(r.difficulty)
            : "Medium") as "Easy" | "Medium" | "Hard",
          topic: String(r.topic || "General").trim(),
        }))
        .filter((r) => r.questionText.length >= 10 && r.options.every((o) => o.length > 0));

      if (formatted.length === 0) {
        setImportStatus(
          "No valid rows found. Columns: questionText, optionA, optionB, optionC, optionD, correctIndex (0-3), explanation, difficulty, topic"
        );
        return;
      }

      const res = await fetch("/api/admin/questions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domainSlug: importDomain, questions: formatted }),
      });
      const data = await res.json();
      if (res.ok) {
        setImportStatus(`Imported ${data.imported} new questions (of ${data.submitted} rows).`);
        loadQuestions();
      } else {
        setImportStatus(data.error || "Import failed");
      }
    } catch {
      setImportStatus("Failed to read CSV file.");
    }
  };

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Admin Command Center</span>
        </Link>

        <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-slate-900">
              Question Bank Manager ({total.toLocaleString()})
            </h1>
            <p className="text-sm text-slate-600">
              View, add, edit, delete, or bulk-import MCQs across all 16 domains.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>Import CSV</span>
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Add Question</span>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search question text or topic..."
                className="pl-9"
              />
            </div>

            <select
              value={domainSlug}
              onChange={(e) => {
                setDomainSlug(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            >
              <option value="all">All Domains ({domains.reduce((s, d) => s + d.questionCount, 0)})</option>
              {domains.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name} ({d.questionCount})
                </option>
              ))}
            </select>

            <select
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            >
              <option value="all">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
        </Card>

        {/* Questions List */}
        {loading ? (
          <div className="flex min-h-[30vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {questions.map((q) => (
              <Card key={q.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">{q.domainName}</Badge>
                    <Badge>{q.topic}</Badge>
                    <Badge
                      variant={
                        q.difficulty === "Easy"
                          ? "success"
                          : q.difficulty === "Hard"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {q.difficulty}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(q.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
                <p className="mt-3 font-bold text-slate-900">{q.questionText}</p>
                <div className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                  {q.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={
                        idx === q.correctIndex
                          ? "rounded-lg bg-emerald-50 px-3 py-1.5 font-bold text-emerald-800 border border-emerald-200"
                          : "rounded-lg bg-slate-50 px-3 py-1.5 text-slate-700"
                      }
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  <strong>Explanation:</strong> {q.explanation}
                </p>
              </Card>
            ))}

            {/* Pagination */}
            <div className="flex items-center justify-between pt-4 text-xs font-semibold text-slate-600">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">
                {editingId ? "Edit Question" : "Add New Question"}
              </h2>
              <button onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveQuestion} className="mt-4 space-y-3.5 text-sm">
              {!editingId && (
                <div>
                  <label className="text-xs font-bold">Domain</label>
                  <select
                    value={formDomain}
                    onChange={(e) => setFormDomain(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  >
                    {domains.map((d) => (
                      <option key={d.slug} value={d.slug}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-bold">Question Text</label>
                <textarea
                  required
                  rows={3}
                  value={formText}
                  onChange={(e) => setFormText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {formOpts.map((opt, idx) => (
                  <div key={idx}>
                    <label className="text-xs font-bold">
                      Option {String.fromCharCode(65 + idx)}
                    </label>
                    <Input
                      required
                      value={opt}
                      onChange={(e) =>
                        setFormOpts((prev) =>
                          prev.map((p, i) => (i === idx ? e.target.value : p))
                        )
                      }
                      className="mt-1"
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-bold">Correct Answer</label>
                  <select
                    value={formCorrect}
                    onChange={(e) => setFormCorrect(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  >
                    <option value={0}>Option A</option>
                    <option value={1}>Option B</option>
                    <option value={2}>Option C</option>
                    <option value={3}>Option D</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold">Difficulty</label>
                  <select
                    value={formDiff}
                    onChange={(e) => setFormDiff(e.target.value as "Easy" | "Medium" | "Hard")}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold">Topic Tag</label>
                  <Input
                    required
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold">Explanation</label>
                <textarea
                  required
                  rows={2}
                  value={formExp}
                  onChange={(e) => setFormExp(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Question"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">Import MCQs via CSV</h2>
              <button onClick={() => setImportOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Required CSV columns:{" "}
              <code>
                questionText, optionA, optionB, optionC, optionD, correctIndex, explanation, difficulty, topic
              </code>
            </p>
            <div className="mt-4">
              <label className="text-xs font-bold">Target Domain</label>
              <select
                value={importDomain}
                onChange={(e) => setImportDomain(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                {domains.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-4">
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={handleCsvFile}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-xs file:font-bold file:text-indigo-700"
              />
            </div>
            {importStatus && (
              <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-xs text-indigo-900">
                {importStatus}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
