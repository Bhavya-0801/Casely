"""The sample case every new account starts with: Operation Silent Ledger (fictional).

It is fully structured up front, so it works without an AI key and shows every page populated.
"""

from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from .ingest import store_chunks
from .models import Case, Document, Entity, Event, Link, User
from .security import sha256
from .text import SUPPORTED, extension

SAMPLE_DIR = Path(__file__).parent / "sample"

DOCS = [
    ("01_FIR_JISHU_GHOSH.txt", "First Information Report", "FIR-JPR-2026-118",
     "Complaint of three unauthorised RTGS/NEFT transfers totalling ₹18,50,000 on 14 Oct, 20:05–20:32."),
    ("02_FINANCIAL_TRANSACTIONS.csv", "Bank ledger", "BNK-TXN-2026-881",
     "Six transfers: three disputed debits from the complainant and three onward movements between recipient accounts."),
    ("03_COMMUNICATION_RECORDS.csv", "Call detail records", "TEL-CDR-2026-104",
     "Five voice calls between SIM-101, SIM-202, SIM-303 and SIM-404 on 14–15 Oct. Metadata only."),
    ("04_DIGITAL_ACCESS_KRISHNA_TAYAL.txt", "System access audit", "SYS-AUDIT-441",
     "Login on WORKSTATION-FIN-02 at 19:41 with the complainant's credential while DEV-77 (issued to Krishna Tayal) was attached."),
    ("05_CCTV_VEHICLE_ROHAN.txt", "CCTV observation", "CCTV-JPR-209",
     "White sedan, partial plate RJ14-DEMO-4821, at an ATM kiosk 21:18–21:21. Occupant not identifiable."),
    ("06_WITNESS_STATEMENT.txt", "Witness statement", "WIT-2026-031",
     "Security guard saw an unfamiliar person in a grey hooded jacket on the premises 19:15–19:35. No identification."),
]

# key, label, type, role, note, owner key, docs (1-based)
ENTITIES = [
    ("jishu", "Jishu Ghosh", "person", "Complainant", "Proprietor, Ghosh Industrial Supplies. Reported the three debits and states he shared no OTPs.", None, [1, 2, 4]),
    ("krishna", "Krishna Tayal", "person", "Contract IT specialist", "Was issued diagnostic adapter DEV-77 on 10 Oct for network servicing; returned it 16 Oct.", None, [3, 4]),
    ("manthan", "Manthan", "person", "Recipient · Acc-1042", "Holder of the account that received ₹8,50,000.", None, [1, 2, 3]),
    ("naman", "Naman", "person", "Recipient · Acc-2281", "Holder of the account that received ₹6,00,000.", None, [1, 2, 3]),
    ("rohan", "Rohan", "person", "Recipient · Acc-9033", "Holder of the account that received ₹4,00,000. Registry match for vehicle RJ14-DEMO-4821.", None, [1, 2, 3, 5]),
    ("sim101", "SIM-101", "phone", "Mobile line", "Registered to Krishna Tayal.", "krishna", [3]),
    ("sim202", "SIM-202", "phone", "Mobile line", "Registered to Manthan.", "manthan", [3]),
    ("sim303", "SIM-303", "phone", "Mobile line", "Registered to Naman.", "naman", [3]),
    ("sim404", "SIM-404", "phone", "Mobile line", "Registered to Rohan.", "rohan", [3]),
    ("acc1042", "Acc-1042", "account", "Bank account (suffix)", "Held by Manthan.", "manthan", [1, 2]),
    ("acc2281", "Acc-2281", "account", "Bank account (suffix)", "Held by Naman.", "naman", [1, 2]),
    ("acc9033", "Acc-9033", "account", "Bank account (suffix)", "Held by Rohan.", "rohan", [1, 2]),
    ("dev77", "DEV-77", "device", "Diagnostic & network adapter", "Issued to Krishna Tayal 10 Oct, returned 16 Oct. Attached to WORKSTATION-FIN-02 19:40–20:35 on 14 Oct.", "krishna", [4]),
    ("rj14", "RJ14-DEMO-4821", "vehicle", "White sedan (partial plate)", "Seen at the JLN Marg ATM kiosk at 21:18. Synthetic registry match: Rohan.", "rohan", [5]),
    ("fin02", "WORKSTATION-FIN-02", "place", "Finance workstation", "2nd floor, Ghosh Industrial Supplies. Internal IP 192.168.1.45.", None, [4]),
]

TRANSFERS = [
    ("jishu", "acc1042", 850000, "2026-10-14", "TXN-001", "Disputed debit. Authorisation is the open question."),
    ("jishu", "acc2281", 600000, "2026-10-14", "TXN-002", "Disputed debit. Authorisation is the open question."),
    ("jishu", "acc9033", 400000, "2026-10-14", "TXN-003", "Disputed debit. Authorisation is the open question."),
    ("acc1042", "acc2281", 500000, "2026-10-14", "TXN-004", "Onward movement between recipients; not an additional loss."),
    ("acc1042", "acc9033", 200000, "2026-10-14", "TXN-005", "Onward movement between recipients; not an additional loss."),
    ("acc2281", "acc9033", 350000, "2026-10-15", "TXN-006", "Onward movement between recipients; not an additional loss."),
]

CALLS = [
    ("sim101", "sim202", "2026-10-14T18:42", 186, "CALL-001"),
    ("sim202", "sim303", "2026-10-14T19:16", 94, "CALL-002"),
    ("sim101", "sim202", "2026-10-14T19:38", 72, "CALL-003"),
    ("sim303", "sim404", "2026-10-14T20:48", 210, "CALL-004"),
    ("sim202", "sim404", "2026-10-15T08:52", 145, "CALL-005"),
]

ACCESS = [
    ("krishna", "dev77", "issued 10–16 Oct", "Device issue and return register", "Issued to him; who handled it on 14 Oct is not recorded."),
    ("dev77", "fin02", "attached 19:40–20:35", "SYS-AUDIT-441 hardware log", "Attachment is logged; the person at the keyboard is not."),
    ("jishu", "fin02", "credential used 19:41", "SYS-AUDIT-441 login event", "His credential was used. The log cannot say by whom."),
]

# at, end, date_only, category, title, detail, entity keys, doc, basis
EVENTS = [
    ("2026-10-10T00:00", None, True, "digital", "DEV-77 issued to Krishna Tayal", "Logged in the device issue register for scheduled network servicing.", ["dev77", "krishna"], 4, "record"),
    ("2026-10-14T18:42", None, False, "communication", "SIM-101 calls SIM-202 (3 min 06 s)", "", ["sim101", "sim202", "krishna", "manthan"], 3, "record"),
    ("2026-10-14T19:15", "2026-10-14T19:30", False, "physical", "Unfamiliar person in grey hooded jacket enters premises", "Seen using the side pedestrian entrance. Face not identifiable.", [], 6, "testimony"),
    ("2026-10-14T19:16", None, False, "communication", "SIM-202 calls SIM-303 (1 min 34 s)", "", ["sim202", "sim303", "manthan", "naman"], 3, "record"),
    ("2026-10-14T19:35", None, False, "physical", "Brief conversation with a second man at the gate", "Under two minutes; words not heard. Both left in different directions.", [], 6, "testimony"),
    ("2026-10-14T19:38", None, False, "communication", "SIM-101 calls SIM-202 (1 min 12 s)", "", ["sim101", "sim202", "krishna", "manthan"], 3, "record"),
    ("2026-10-14T19:40", "2026-10-14T20:35", False, "digital", "DEV-77 attached to WORKSTATION-FIN-02", "", ["dev77", "fin02"], 4, "record"),
    ("2026-10-14T19:41", None, False, "digital", "Login with Jishu Ghosh's credential", "Interactive login at 19:41:02 on the finance workstation.", ["fin02", "jishu"], 4, "record"),
    ("2026-10-14T19:42", None, False, "digital", "Banking portal security credential reset", "Recorded at 19:42:15.", ["fin02"], 4, "record"),
    ("2026-10-14T20:05", "2026-10-14T20:32", False, "financial", "Three transfers debit ₹18,50,000", "₹8,50,000 → Acc-1042, ₹6,00,000 → Acc-2281, ₹4,00,000 → Acc-9033.", ["jishu", "acc1042", "acc2281", "acc9033"], 1, "record"),
    ("2026-10-14T20:34", None, False, "digital", "Workstation session locked", "Session terminated at 20:34:10.", ["fin02"], 4, "record"),
    ("2026-10-14T20:48", None, False, "communication", "SIM-303 calls SIM-404 (3 min 30 s)", "", ["sim303", "sim404", "naman", "rohan"], 3, "record"),
    ("2026-10-14T21:18", "2026-10-14T21:21", False, "physical", "Sedan RJ14-DEMO-4821 stops at ATM kiosk", "Occupant in dark jacket and cap uses the ATM 21:19–21:21. Not identifiable.", ["rj14", "rohan"], 5, "record"),
    ("2026-10-15T08:52", None, False, "communication", "SIM-202 calls SIM-404 (2 min 25 s)", "", ["sim202", "sim404", "manthan", "rohan"], 3, "record"),
    ("2026-10-15T10:00", None, False, "legal", "FIR-JPR-2026-118 registered", "Sec. 420/120B IPC and Sec. 66D IT Act.", ["jishu"], 1, "record"),
    ("2026-10-15T14:30", None, False, "legal", "Witness statement recorded (WIT-2026-031)", "", [], 6, "record"),
    ("2026-10-16T00:00", None, True, "digital", "DEV-77 returned by Krishna Tayal", "", ["dev77", "krishna"], 4, "record"),
]

BRIEF = {
    "findings": [
        {"text": "The complainant's credential was used on the finance workstation at 19:41, 24 minutes before the first transfer.", "docs": ["D4"]},
        {"text": "DEV-77, issued to Krishna Tayal four days earlier, was attached to that workstation for the whole session.", "docs": ["D4"]},
        {"text": "SIM-101 (Krishna Tayal) called SIM-202 (Manthan) at 19:38, three minutes before the login.", "docs": ["D3"]},
        {"text": "After onward transfers, Acc-9033 (Rohan) holds the largest share: ₹9,50,000 of the ₹18,50,000.", "docs": ["D2"]},
        {"text": "A sedan registered to Rohan stopped at an ATM 46 minutes after the last transfer. The occupant was not identified.", "docs": ["D5"]},
    ],
    "open_questions": [
        "Who was physically at WORKSTATION-FIN-02 at 19:41? There is no camera inside the office.",
        "Does the grey-jacketed visitor (19:15–19:35) connect to the workstation session?",
        "Request ATM withdrawal logs for the kiosk at 21:19–21:21.",
        "Request bank timestamps for TXN-004 and TXN-005, which the ledger dates but does not time.",
        "Establish who used SIM-101 to SIM-404 during the calls; subscriber records name owners, not callers.",
    ],
}

SUMMARY = (
    "On the evening of 14 October 2026, three transfers totalling ₹18,50,000 left the business current account of "
    "Jishu Ghosh within a 27-minute window. The complainant states he authorised none of them and shared no OTPs. "
    "The record set covers the workstation access log, the device issue register, call metadata for four SIMs, the "
    "bank ledger, a CCTV observation and one witness statement."
)


def create_sample_case(db: Session, user: User) -> Case:
    case = Case(
        owner_id=user.id,
        ref="CR-2026-0842",
        title="Operation Silent Ledger",
        category="Unauthorised electronic fund transfer",
        location="Jaipur, Rajasthan",
        summary=SUMMARY,
        reported_loss=1850000,
        currency="INR",
        brief=BRIEF,
        brief_updated_at=datetime.now(timezone.utc),
        is_sample=True,
    )
    db.add(case)
    db.flush()

    docs: list[Document] = []
    for i, (fname, kind, ref, summary) in enumerate(DOCS, start=1):
        data = (SAMPLE_DIR / fname).read_bytes()
        text = data.decode("utf-8").replace("\r\n", "\n").strip()
        d = Document(
            case_id=case.id, seq=i, filename=fname, kind=kind, ref=ref, summary=summary,
            mime=SUPPORTED[extension(fname)], size=len(data), sha256=sha256(data), text=text,
            content=data, status="ready", counts={}, uploaded_by=user.id,
        )
        db.add(d)
        docs.append(d)
    db.flush()
    for d in docs:
        store_chunks(db, d)

    ents: dict[str, Entity] = {}
    for k, label, etype, role, note, _owner, dnums in ENTITIES:
        e = Entity(case_id=case.id, label=label, type=etype, role=role, note=note, aliases=[],
                   doc_ids=[docs[n - 1].id for n in dnums], origin="seed")
        db.add(e)
        ents[k] = e
    db.flush()
    for k, *_rest in ENTITIES:
        owner = _rest[4]
        if owner:
            ents[k].owner_id = ents[owner].id

    def link(src, tgt, ltype, label, doc_n, basis, caveat, **kw):
        db.add(Link(case_id=case.id, source_id=ents[src].id, target_id=ents[tgt].id, type=ltype, label=label,
                    basis=basis, caveat=caveat, classification="documented", doc_id=docs[doc_n - 1].id, origin="seed", **kw))

    for src, tgt, amt, date, ref, caveat in TRANSFERS:
        link(src, tgt, "transfer", f"₹{amt / 100000:.1f}L", 2, f"{ref}, ₹{amt:,.0f}", caveat, amount=float(amt), occurred_at=date)
    for k, *_rest in ENTITIES:
        owner = _rest[4]
        if owner:
            e = ents[k]
            label = {"phone": "subscriber", "account": "account holder", "vehicle": "registry match", "device": "issued to"}[e.type]
            if e.type == "device":
                continue  # covered by the access link below
            doc_n = {"phone": 3, "account": 2, "vehicle": 5}[e.type]
            link(owner, k, "ownership", label, doc_n,
                 {"phone": "Telecom subscriber record", "account": "Bank beneficiary record", "vehicle": "Synthetic vehicle registry"}[e.type],
                 {"phone": "Subscriber identity only. The person using the phone is not established.",
                  "account": "Holding the account does not show knowledge of where the money came from.",
                  "vehicle": "Registration match only. The driver was not identified."}[e.type])
    for src, tgt, at, secs, ref in CALLS:
        link(src, tgt, "call", f"{at[11:]} · {secs}s", 3, f"{ref}, {secs} seconds",
             "Shows the lines were in contact. Who spoke and what was said is not recorded.", occurred_at=at, duration_seconds=secs)
    for src, tgt, label, basis, caveat in ACCESS:
        link(src, tgt, "access", label, 4, basis, caveat)

    for at, end, date_only, cat, title, detail, ekeys, doc_n, basis in EVENTS:
        db.add(Event(case_id=case.id, at=at, end_at=end, date_only=date_only, category=cat, title=title, detail=detail,
                     basis=basis, entity_ids=[ents[k].id for k in ekeys], doc_id=docs[doc_n - 1].id, origin="seed"))
    db.flush()
    return case
