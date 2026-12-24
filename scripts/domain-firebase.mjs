// Domain di Firebase Hosting. Mendaftarkan domain TIDAK mengalihkan pengunjung; itu baru terjadi saat catatan A/CNAME di DNS diganti.
//   node scripts/domain-firebase.mjs                                  lihat status dan catatan DNS yang diminta
//   node scripts/domain-firebase.mjs daftar danawarga.id               daftarkan
//   node scripts/domain-firebase.mjs daftar www.danawarga.id danawarga.id   daftarkan sebagai pengalihan 301
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
const PROYEK = "danawarga-id", INDUK = `projects/${PROYEK}/sites/${PROYEK}/customDomains`;
const gcloud = [join(process.env.LOCALAPPDATA ?? "", "Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd")].find(existsSync) ?? "gcloud";
const token = spawnSync(`"${gcloud}" auth print-access-token`, { shell: true, encoding: "utf8" }).stdout.trim();
async function api(method, jalur, body) {
  const r = await fetch(`https://firebasehosting.googleapis.com/v1beta1/${jalur}`, { method, headers: { authorization: `Bearer ${token}`, "x-goog-user-project": PROYEK, "content-type": "application/json" }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${jalur}: ${r.status} ${j.error?.message ?? ""}`);
  return j;
}
const [aksi, domain, alih] = process.argv.slice(2);
if (aksi === "daftar") { await api("POST", `${INDUK}?customDomainId=${domain}`, alih ? { redirectTarget: alih } : {}); await new Promise((r) => setTimeout(r, 8000)); }
const catatan = (u) => (u ?? []).flatMap((d) => (d.records ?? []).map((r) => `     ${r.requiredAction ?? "ada"} ${r.type} ${r.domainName} -> ${r.rdata}`));
for (const d of (await api("GET", INDUK)).customDomains ?? []) {
  console.log(`\n${d.name.split("/").pop()}${d.redirectTarget ? ` (alih ke ${d.redirectTarget})` : ""}: kepemilikan ${d.ownershipState}, host ${d.hostState}, sertifikat ${d.cert?.state ?? "-"} (${d.cert?.type ?? "-"})`);
  console.log("   DNS diminta:"); console.log(catatan(d.requiredDnsUpdates?.desired).join("\n"));
  const v = d.cert?.verification;
  if (v?.dns) { console.log("   DNS sertifikat:"); console.log(catatan(v.dns.desired).join("\n")); }
  if (v?.http) console.log("   HTTP sertifikat:", v.http.path);
  for (const i of d.issues ?? []) console.log("   catatan:", i.message);
}
