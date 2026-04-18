import { useEffect, useState, type FormEvent } from "react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";

interface ParentRow {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  linkedStudents: number;
}

const ParentAccountsAdmin = () => {
  const [parents, setParents] = useState<ParentRow[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [linkParentId, setLinkParentId] = useState<number | "">("");
  const [studentId, setStudentId] = useState("");
  const [relation, setRelation] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    const { data } = await api.get<{ parents: ParentRow[] }>("parents");
    setParents(data.parents || []);
    if (data.parents?.length && linkParentId === "") {
      setLinkParentId(data.parents[0].id);
    }
  };

  useEffect(() => {
    load().catch(() => setErr("Không tải danh sách phụ huynh."));
  }, []);

  const createAccount = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const { data } = await api.post<{ parentId: number }>("parents", {
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setMsg(`Đã tạo tài khoản phụ huynh (id ${data.parentId}).`);
      setEmail("");
      setPassword("");
      setFullName("");
      setPhone("");
      await load();
      setLinkParentId(data.parentId);
    } catch (ex: unknown) {
      const m =
        typeof ex === "object" && ex && "response" in ex
          ? String((ex as { response?: { data?: { message?: string } } }).response?.data?.message || "")
          : "";
      setErr(m || "Tạo thất bại.");
    }
  };

  const link = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (linkParentId === "" || !studentId.trim()) {
      setErr("Chọn phụ huynh và nhập mã id học sinh.");
      return;
    }
    try {
      await api.post(`parents/${linkParentId}/link-student`, {
        studentId: Number(studentId),
        relation: relation.trim() || undefined,
      });
      setMsg("Đã liên kết học sinh.");
      setStudentId("");
      setRelation("");
      await load();
    } catch (ex: unknown) {
      const m =
        typeof ex === "object" && ex && "response" in ex
          ? String((ex as { response?: { data?: { message?: string } } }).response?.data?.message || "")
          : "";
      setErr(m || "Liên kết thất bại.");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold text-gray-900">Tài khoản phụ huynh</h2>
      {err ? <p className="text-sm text-red-600">{err}</p> : null}
      {msg ? <p className="text-sm text-green-700">{msg}</p> : null}

      <Card className="p-6">
        <h3 className="mb-3 font-medium">Tạo tài khoản mới</h3>
        <form onSubmit={createAccount} className="grid gap-3 sm:grid-cols-2">
          <input
            className="rounded border px-3 py-2 text-sm"
            placeholder="Email đăng nhập"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="rounded border px-3 py-2 text-sm"
            placeholder="Mật khẩu (≥8 ký tự)"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <input
            className="rounded border px-3 py-2 text-sm"
            placeholder="Họ tên phụ huynh"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <input
            className="rounded border px-3 py-2 text-sm"
            placeholder="Số điện thoại"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <div className="sm:col-span-2">
            <MotionButton type="submit" variant="primary">
              Tạo
            </MotionButton>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h3 className="mb-3 font-medium">Liên kết học sinh</h3>
        <form onSubmit={link} className="space-y-3">
          <select
            className="w-full rounded border px-3 py-2 text-sm"
            value={linkParentId === "" ? "" : String(linkParentId)}
            onChange={(e) => setLinkParentId(e.target.value ? Number(e.target.value) : "")}
          >
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} — {p.fullName} ({p.email}) — {p.linkedStudents} HS
              </option>
            ))}
          </select>
          <input
            className="w-full rounded border px-3 py-2 text-sm"
            placeholder="ID học sinh (số trong DB)"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />
          <input
            className="w-full rounded border px-3 py-2 text-sm"
            placeholder="Quan hệ (vd: Cha, Mẹ)"
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
          />
          <MotionButton type="submit" variant="secondary">
            Liên kết
          </MotionButton>
        </form>
      </Card>

      <Card className="p-6">
        <h3 className="mb-2 font-medium">Danh sách</h3>
        <ul className="text-sm text-gray-700">
          {parents.map((p) => (
            <li key={p.id} className="border-b border-gray-100 py-2">
              #{p.id} {p.fullName} — {p.email} — {p.linkedStudents} HS
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default ParentAccountsAdmin;
