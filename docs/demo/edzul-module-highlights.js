/* ============================================================================
 * EduX — Module Highlights (school demo)
 * --------------------------------------------------------------------------
 * Visual language from surf_school_intro_lesson:
 *   navy + cream, coral accents, slim inner frame, Georgia + Calibri
 *
 * Usage:
 *   cd docs/demo && node edzul-module-highlights.js
 * Output:
 *   ../EduX-Module-Highlights.pptx
 * ============================================================================ */

const pptxgen = require("pptxgenjs");

const NAVY = "0F2A4F";
const NAVY_DEEP = "0A1E3C";
const CREAM = "EFE9DC";
const CREAM_DEEP = "E2D9C5";
const CORAL = "E8B27D";
const INK = "111A2E";
const INK_SOFT = "3A4A66";
const PAPER_LINE = "C9BFA8";
const NAVY_LINE = "27406B";
const CREAM_DIM = "BFB7A6";

const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const M = 0.55;
const FRAME_INSET = 0.22;

const FONT_HEAD = "Georgia";
const FONT_SANS = "Calibri";
const FONT_MONO = "Consolas";

const TOTAL = 14;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "EduX — What the school gets";
pres.author = "EduX";
pres.subject = "Module highlights for a school demo";
pres.company = "EduX";

function addFrame(slide, color) {
  slide.addShape("rect", {
    x: FRAME_INSET,
    y: FRAME_INSET,
    w: SLIDE_W - FRAME_INSET * 2,
    h: SLIDE_H - FRAME_INSET * 2,
    fill: { type: "none" },
    line: { color, width: 0.5 },
  });
}

function addEyebrow(slide, text, color) {
  slide.addText(text, {
    x: M,
    y: M,
    w: 8.2,
    h: 0.32,
    fontFace: FONT_SANS,
    fontSize: 11,
    color,
    charSpacing: 3.2,
    margin: 0,
    valign: "middle",
  });
}

function addPageIndicator(slide, n, color) {
  slide.addText(`${String(n).padStart(2, "0")}  /  ${String(TOTAL).padStart(2, "0")}`, {
    x: SLIDE_W - M - 2.1,
    y: M,
    w: 2.1,
    h: 0.32,
    fontFace: FONT_MONO,
    fontSize: 11,
    color,
    charSpacing: 2,
    margin: 0,
    align: "right",
    valign: "middle",
  });
}

function addFooter(slide, text, color) {
  slide.addText(text, {
    x: M,
    y: 7.08,
    w: 10.4,
    h: 0.22,
    fontFace: FONT_SANS,
    fontSize: 10,
    color,
    charSpacing: 2.4,
    margin: 0,
    valign: "middle",
  });
}

function card(slide, x, y, w, h, fill) {
  slide.addShape(pres.shapes.RECTANGLE, {
    x,
    y,
    w,
    h,
    fill: { color: fill },
    line: { type: "none" },
  });
}

// ============================================================================
// 01 Cover
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: NAVY };
  addFrame(s, NAVY_LINE);

  s.addText("EDUX  ·  SCHOOL DEMO  ·  2026", {
    x: M + 0.15,
    y: M + 0.08,
    w: 8.4,
    h: 0.3,
    fontFace: FONT_SANS,
    fontSize: 12,
    color: CREAM,
    charSpacing: 3.4,
    margin: 0,
  });

  s.addText("The school,\nin one place.", {
    x: M + 0.15,
    y: 2.15,
    w: 12,
    h: 2.05,
    fontFace: FONT_HEAD,
    fontSize: 48,
    color: CREAM,
    bold: true,
    margin: 0,
  });
  s.addText(
    "Academics, people, attendance, exams, fees, payroll, campus, and parents — one product the principal, the clerk, the teacher, and the parent can actually use.",
    {
      x: M + 0.15,
      y: 4.4,
      w: 10.4,
      h: 0.85,
      fontFace: FONT_SANS,
      fontSize: 18,
      color: CREAM_DIM,
      margin: 0,
    },
  );

  s.addShape(pres.shapes.RECTANGLE, {
    x: M + 0.15,
    y: 5.5,
    w: 3.2,
    h: 0.012,
    fill: { color: CORAL },
    line: { type: "none" },
  });
  s.addText("KEY POINTS   ·   EVERY MODULE WE WILL SHOW", {
    x: M + 0.15,
    y: 5.7,
    w: 9,
    h: 0.28,
    fontFace: FONT_SANS,
    fontSize: 12,
    color: CORAL,
    charSpacing: 2.2,
    margin: 0,
  });
  addPageIndicator(s, 1, CREAM_DIM);
}

// ============================================================================
// 02 Three people, one school
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "01  ·  WHO WALKS IN", INK_SOFT);
  addPageIndicator(s, 2, INK_SOFT);
  s.addText("One school. Three doors.", {
    x: M,
    y: 1.05,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 30,
    color: INK,
    bold: true,
    margin: 0,
  });

  const doors = [
    {
      n: "01",
      title: "Staff",
      who: "Principal, teacher, clerk, driver",
      body: "Each person sees only their job. A teacher marks class and checks in. An accountant collects fees. The menu never looks the same for everyone.",
    },
    {
      n: "02",
      title: "Parent",
      who: "Guardian of enrolled children",
      body: "Attendance, results, timetable, diary, fees, leave, inbox. Their children only. They never see the school’s back office.",
    },
    {
      n: "03",
      title: "School group",
      who: "If you run more than one campus",
      body: "Each school is its own world. A company user cannot walk into a school login. Data stays on the right campus.",
    },
  ];
  doors.forEach((d, i) => {
    const x = M + i * 4.05;
    card(s, x, 1.78, 3.88, 4.55, i === 0 ? NAVY : CREAM_DEEP);
    s.addText(d.n, {
      x: x + 0.28,
      y: 2.0,
      w: 3.3,
      h: 0.28,
      fontFace: FONT_MONO,
      fontSize: 12,
      color: i === 0 ? CORAL : INK_SOFT,
      charSpacing: 2,
      margin: 0,
    });
    s.addText(d.title, {
      x: x + 0.28,
      y: 2.4,
      w: 3.3,
      h: 0.46,
      fontFace: FONT_HEAD,
      fontSize: 26,
      color: i === 0 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    s.addText(d.who, {
      x: x + 0.28,
      y: 2.95,
      w: 3.3,
      h: 0.36,
      fontFace: FONT_SANS,
      fontSize: 13,
      italic: true,
      color: i === 0 ? CREAM_DIM : INK_SOFT,
      margin: 0,
    });
    s.addText(d.body, {
      x: x + 0.28,
      y: 3.5,
      w: 3.3,
      h: 2.4,
      fontFace: FONT_SANS,
      fontSize: 15,
      color: i === 0 ? "D8DEE8" : INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 03 Module map
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "02  ·  THE MAP", INK_SOFT);
  addPageIndicator(s, 3, INK_SOFT);
  s.addText("Everything we cover today.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.46,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const mods = [
    ["01", "Academics", "Year, structure, syllabus, diary"],
    ["02", "People", "Students, parents, staff"],
    ["03", "Presence", "Class & staff attendance, leave"],
    ["04", "The day", "Timetable and the school clock"],
    ["05", "Exams", "Papers, marks, published results"],
    ["06", "Fees", "Heads, dues, collect, ledger"],
    ["07", "Payroll", "Salary heads, package, monthly run"],
    ["08", "Store", "Books and kits — not a fee"],
    ["09", "Transport", "Vehicles, stops, assignments"],
    ["10", "Hostel", "Blocks, rooms, allocations"],
    ["11", "Campus", "Buildings, visitors, holidays"],
    ["12", "Voice", "Notices, automation, AI assistant"],
  ];
  mods.forEach((m, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = M + col * 3.1;
    const y = 1.68 + row * 1.7;
    card(s, x, y, 2.95, 1.52, row === 0 ? NAVY : CREAM_DEEP);
    const num = row === 0 ? CORAL : INK_SOFT;
    const title = row === 0 ? CREAM : INK;
    const body = row === 0 ? CREAM_DIM : INK_SOFT;
    s.addText(m[0], {
      x: x + 0.18,
      y: y + 0.16,
      w: 2.58,
      h: 0.22,
      fontFace: FONT_MONO,
      fontSize: 11,
      color: num,
      charSpacing: 1.4,
      margin: 0,
    });
    s.addText(m[1], {
      x: x + 0.18,
      y: y + 0.44,
      w: 2.58,
      h: 0.38,
      fontFace: FONT_HEAD,
      fontSize: 18,
      color: title,
      bold: true,
      margin: 0,
    });
    s.addText(m[2], {
      x: x + 0.18,
      y: y + 0.9,
      w: 2.58,
      h: 0.42,
      fontFace: FONT_SANS,
      fontSize: 13,
      color: body,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 04 Academics
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "03  ·  ACADEMICS", INK_SOFT);
  addPageIndicator(s, 4, INK_SOFT);
  s.addText("The year first. Then the tree.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.46,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const items = [
    ["Academic year", "One active year holds enrollments, fees, exams, and payroll. Promote students when the year turns."],
    ["Structure", "Course → grade → section. Subjects hang on the tree. No loose class lists."],
    ["Syllabus", "What must be taught — units and topics, published for the section."],
    ["Diary", "What happened today — homework, classwork, remarks parents can read."],
    ["Weekly milestones", "Are we on pace this week? Teachers update; leadership sees the gap."],
    ["Staff curriculum", "Who is allowed to teach what. Feeds the timetable later."],
  ];
  items.forEach((it, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = M + col * 4.05;
    const y = 1.68 + row * 2.35;
    card(s, x, y, 3.88, 2.18, CREAM_DEEP);
    s.addText(String(i + 1).padStart(2, "0"), {
      x: x + 0.22,
      y: y + 0.2,
      w: 3.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 12,
      color: INK_SOFT,
      margin: 0,
    });
    s.addText(it[0], {
      x: x + 0.22,
      y: y + 0.5,
      w: 3.4,
      h: 0.38,
      fontFace: FONT_HEAD,
      fontSize: 18,
      color: INK,
      bold: true,
      margin: 0,
    });
    s.addText(it[1], {
      x: x + 0.22,
      y: y + 0.98,
      w: 3.4,
      h: 0.95,
      fontFace: FONT_SANS,
      fontSize: 14,
      color: INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 05 People
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "04  ·  PEOPLE", INK_SOFT);
  addPageIndicator(s, 5, INK_SOFT);
  s.addText("Every child has a seat and a family.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const people = [
    {
      k: "Students",
      pts: [
        "Enrolled into a section for the active year",
        "Roll number is the daily handle",
        "Promotion when the year turns",
        "Import for a new campus, not a spreadsheet forever",
      ],
    },
    {
      k: "Parents",
      pts: [
        "Linked to their own children only",
        "Invite to the parent portal",
        "Fees, results, diary, leave hang off this link",
        "No access to other families",
      ],
    },
    {
      k: "Staff",
      pts: [
        "Teachers and support staff in one directory",
        "Assignments feed the timetable",
        "GPS check-in for themselves",
        "Leave apply and approve in the same product",
      ],
    },
  ];
  people.forEach((p, i) => {
    const x = M + i * 4.05;
    card(s, x, 1.72, 3.88, 4.62, i === 1 ? NAVY : CREAM_DEEP);
    s.addText(p.k, {
      x: x + 0.28,
      y: 1.95,
      w: 3.3,
      h: 0.46,
      fontFace: FONT_HEAD,
      fontSize: 24,
      color: i === 1 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    p.pts.forEach((line, j) => {
      s.addText(line, {
        x: x + 0.28,
        y: 2.6 + j * 0.78,
        w: 3.3,
        h: 0.7,
        fontFace: FONT_SANS,
        fontSize: 15,
        color: i === 1 ? "D8DEE8" : INK_SOFT,
        margin: 0,
      });
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 06 Presence
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "05  ·  PRESENCE", INK_SOFT);
  addPageIndicator(s, 6, INK_SOFT);
  s.addText("Who is here. Who is not.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.46,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const rows = [
    ["Class attendance", "Teacher marks the section for the day. Parents see their own child’s record. Not a paper register that never leaves the staff room."],
    ["My Attendance", "Every staff member checks in and out on their own phone, with GPS. They see only their day and their history — never the whole roster."],
    ["Employee roster", "Principal sees who is in, who is out, and monthly hours. Separate book from student attendance."],
    ["Leave", "Staff apply. Approvers decide. Same-day leave is a real day. Parents apply for a child from the portal."],
  ];
  rows.forEach((r, i) => {
    const y = 1.66 + i * 1.22;
    card(s, M, y, 12.23, 1.1, i % 2 === 0 ? CREAM_DEEP : "F6F1E6");
    s.addText(String(i + 1).padStart(2, "0"), {
      x: M + 0.28,
      y: y + 0.34,
      w: 0.7,
      h: 0.42,
      fontFace: FONT_MONO,
      fontSize: 16,
      color: INK_SOFT,
      margin: 0,
      valign: "middle",
    });
    s.addText(r[0], {
      x: M + 1.15,
      y: y + 0.16,
      w: 3.4,
      h: 0.78,
      fontFace: FONT_HEAD,
      fontSize: 18,
      color: INK,
      bold: true,
      margin: 0,
      valign: "middle",
    });
    s.addText(r[1], {
      x: M + 4.7,
      y: y + 0.16,
      w: 7.2,
      h: 0.78,
      fontFace: FONT_SANS,
      fontSize: 15,
      color: INK_SOFT,
      margin: 0,
      valign: "middle",
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 07 The school day
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "06  ·  THE SCHOOL DAY", INK_SOFT);
  addPageIndicator(s, 7, INK_SOFT);
  s.addText("The clock the whole campus shares.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const day = [
    ["01", "Structures", "Bell times and period shapes live in a timetable structure — not a one-off Excel."],
    ["02", "Weekly grid", "Who teaches what, where, and when. Conflicts are visible before the term starts."],
    ["03", "Teacher home", "A teacher opens the day and sees the next period, their sections, and a path to mark attendance."],
    ["04", "Parent view", "The same timetable, for their child only. No guessing which room or which teacher."],
  ];
  day.forEach((d, i) => {
    const x = M + (i % 2) * 6.15;
    const y = 1.7 + Math.floor(i / 2) * 2.35;
    card(s, x, y, 5.95, 2.18, i === 0 ? NAVY : CREAM_DEEP);
    s.addText(d[0], {
      x: x + 0.28,
      y: y + 0.24,
      w: 5.35,
      h: 0.26,
      fontFace: FONT_MONO,
      fontSize: 13,
      color: i === 0 ? CORAL : INK_SOFT,
      margin: 0,
    });
    s.addText(d[1], {
      x: x + 0.28,
      y: y + 0.58,
      w: 5.35,
      h: 0.4,
      fontFace: FONT_HEAD,
      fontSize: 22,
      color: i === 0 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    s.addText(d[2], {
      x: x + 0.28,
      y: y + 1.1,
      w: 5.35,
      h: 0.8,
      fontFace: FONT_SANS,
      fontSize: 15,
      color: i === 0 ? "D8DEE8" : INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 08 Exams
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "07  ·  EXAMINATIONS", INK_SOFT);
  addPageIndicator(s, 8, INK_SOFT);
  s.addText("Exam → schedule → marks → results.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const steps = [
    ["1", "Define the exam", "Name it, set the scale, keep it reusable for the year."],
    ["2", "Seat the papers", "Schedule on the calendar with paper breakup — not a side WhatsApp."],
    ["3", "Enter marks", "Teachers enter against the paper. Assigned sections only."],
    ["4", "Publish results", "Staff see the book. Parents see their child. Nothing leaks sideways."],
  ];
  steps.forEach((st, i) => {
    const x = M + i * 3.1;
    card(s, x, 1.75, 2.95, 4.5, i === 3 ? NAVY : CREAM_DEEP);
    s.addText(st[0], {
      x: x + 0.22,
      y: 2.0,
      w: 2.5,
      h: 0.7,
      fontFace: FONT_HEAD,
      fontSize: 40,
      color: i === 3 ? CORAL : INK,
      bold: true,
      margin: 0,
    });
    s.addText(st[1], {
      x: x + 0.22,
      y: 2.9,
      w: 2.5,
      h: 1.1,
      fontFace: FONT_HEAD,
      fontSize: 20,
      color: i === 3 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    s.addText(st[2], {
      x: x + 0.22,
      y: 4.15,
      w: 2.5,
      h: 1.7,
      fontFace: FONT_SANS,
      fontSize: 15,
      color: i === 3 ? "D8DEE8" : INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 09 Fees
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "08  ·  FEES & LEDGER", INK_SOFT);
  addPageIndicator(s, 9, INK_SOFT);
  s.addText("One fee book. Walk-in ready.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.46,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const fees = [
    ["Heads", "Tuition, bus, hostel, exam — named charges the school actually uses."],
    ["Section default", "Terms and due dates for the whole class. One child can still be customized."],
    ["Dues", "Who owes what. Overdue is obvious. Message the parent from the list."],
    ["Collect", "A parent walks in. Search the child. Record the payment. Receipt in the same flow."],
    ["Refunds", "Money back without rewriting history."],
    ["Ledger", "The school account book. Payroll can post here. Store stays out of it."],
  ];
  fees.forEach((f, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = M + col * 4.05;
    const y = 1.68 + row * 2.35;
    card(s, x, y, 3.88, 2.18, CREAM_DEEP);
    s.addText(String(i + 1).padStart(2, "0"), {
      x: x + 0.22,
      y: y + 0.2,
      w: 3.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 12,
      color: INK_SOFT,
      margin: 0,
    });
    s.addText(f[0], {
      x: x + 0.22,
      y: y + 0.5,
      w: 3.4,
      h: 0.38,
      fontFace: FONT_HEAD,
      fontSize: 20,
      color: INK,
      bold: true,
      margin: 0,
    });
    s.addText(f[1], {
      x: x + 0.22,
      y: y + 1.0,
      w: 3.4,
      h: 0.9,
      fontFace: FONT_SANS,
      fontSize: 14,
      color: INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 10 Payroll
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "09  ·  PAYROLL", INK_SOFT);
  addPageIndicator(s, 10, INK_SOFT);
  s.addText("Heads  →  package  →  run.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const pay = [
    ["01  Salary heads", "Earnings and deductions the school uses. PF is a deduction, not extra salary."],
    ["02  Staff salary", "Each employee’s package. Salary is earnings. Deductions sit beside it, never on top of it."],
    ["03  Monthly run", "Load the month, populate staff, mark paid, submit. Pending becomes paid in the same place."],
    ["04  Insights", "Cost, payable, cuts, bonuses from the same tables. No second spreadsheet."],
  ];
  pay.forEach((p, i) => {
    const y = 1.7 + i * 1.2;
    card(s, M, y, 12.23, 1.08, i === 2 ? NAVY : CREAM_DEEP);
    s.addText(p[0], {
      x: M + 0.32,
      y: y + 0.16,
      w: 11.6,
      h: 0.32,
      fontFace: FONT_HEAD,
      fontSize: 18,
      color: i === 2 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    s.addText(p[1], {
      x: M + 0.32,
      y: y + 0.52,
      w: 11.6,
      h: 0.4,
      fontFace: FONT_SANS,
      fontSize: 15,
      color: i === 2 ? "D8DEE8" : INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 11 Campus operations
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "10  ·  CAMPUS LIFE", INK_SOFT);
  addPageIndicator(s, 11, INK_SOFT);
  s.addText("The campus, not only the classroom.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const ops = [
    ["Store", "Books, kits, uniforms. Office sells. Parents can see dues — they cannot place the order. A shop, not a fee."],
    ["Transport", "Vehicles, pickup points, student assignments. The bus fee lives in Fees. This module runs the fleet."],
    ["Hostel", "Blocks, rooms, staff on duty, who sleeps where. Hostel rent is a fee head. This is the bed map."],
    ["Visitors", "Front desk: who came, why, and whether they are still on campus."],
    ["Infrastructure", "Buildings, floors, rooms — the same rooms the timetable uses."],
    ["Holidays", "The calendar the attendance and leave engines already respect."],
  ];
  ops.forEach((o, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = M + col * 4.05;
    const y = 1.68 + row * 2.35;
    card(s, x, y, 3.88, 2.18, CREAM_DEEP);
    s.addText(o[0], {
      x: x + 0.22,
      y: y + 0.22,
      w: 3.4,
      h: 0.4,
      fontFace: FONT_HEAD,
      fontSize: 20,
      color: INK,
      bold: true,
      margin: 0,
    });
    s.addText(o[1], {
      x: x + 0.22,
      y: y + 0.72,
      w: 3.4,
      h: 1.2,
      fontFace: FONT_SANS,
      fontSize: 14,
      color: INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 12 Voice + AI
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "11  ·  VOICE & ASSISTANT", INK_SOFT);
  addPageIndicator(s, 12, INK_SOFT);
  s.addText("Tell the school. Ask the school.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const voice = [
    ["Notifications", "Due reminders, leave updates, daily facts — from the same events the school already records."],
    ["Publications", "Circulars and notices with an approval path. Not a leaked PDF in a parent group."],
    ["Automation", "Templates and rules so the office does not type the same message 400 times."],
    ["ZAI", "A school assistant inside the product. Ask for dues, a student, or today’s absences — not a generic chatbot."],
  ];
  voice.forEach((v, i) => {
    const x = M + (i % 2) * 6.15;
    const y = 1.7 + Math.floor(i / 2) * 2.35;
    card(s, x, y, 5.95, 2.18, i === 3 ? NAVY : CREAM_DEEP);
    s.addText(v[0], {
      x: x + 0.28,
      y: y + 0.28,
      w: 5.4,
      h: 0.42,
      fontFace: FONT_HEAD,
      fontSize: 22,
      color: i === 3 ? CREAM : INK,
      bold: true,
      margin: 0,
    });
    s.addText(v[1], {
      x: x + 0.28,
      y: y + 0.86,
      w: 5.4,
      h: 1.0,
      fontFace: FONT_SANS,
      fontSize: 16,
      color: i === 3 ? "D8DEE8" : INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 13 Trust
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: CREAM };
  addFrame(s, PAPER_LINE);
  addEyebrow(s, "12  ·  TRUST", INK_SOFT);
  addPageIndicator(s, 13, INK_SOFT);
  s.addText("The right person sees the right child.", {
    x: M,
    y: 1.02,
    w: 12.2,
    h: 0.5,
    fontFace: FONT_HEAD,
    fontSize: 28,
    color: INK,
    bold: true,
    margin: 0,
  });

  const trust = [
    ["Roles, not one password", "School Admin, Principal, Class Teacher, Clerk, Accountant, Driver, Parent — each with a real permission set."],
    ["Own data stays own", "A teacher checks in without seeing every employee. A parent never opens another family’s fees."],
    ["School login is the school", "A company user cannot sign in on the school website. The campus is the campus."],
    ["Import, then run", "Bring students and staff in once. Day two is marking attendance and collecting a fee — not rebuilding Excel."],
  ];
  trust.forEach((t, i) => {
    const x = M + (i % 2) * 6.15;
    const y = 1.7 + Math.floor(i / 2) * 2.35;
    card(s, x, y, 5.95, 2.18, CREAM_DEEP);
    s.addText(t[0], {
      x: x + 0.28,
      y: y + 0.28,
      w: 5.4,
      h: 0.5,
      fontFace: FONT_HEAD,
      fontSize: 20,
      color: INK,
      bold: true,
      margin: 0,
    });
    s.addText(t[1], {
      x: x + 0.28,
      y: y + 0.9,
      w: 5.4,
      h: 1.0,
      fontFace: FONT_SANS,
      fontSize: 16,
      color: INK_SOFT,
      margin: 0,
    });
  });
  addFooter(s, "EDUX   MODULE HIGHLIGHTS", INK_SOFT);
}

// ============================================================================
// 14 Close
// ============================================================================
{
  const s = pres.addSlide();
  s.background = { color: NAVY };
  addFrame(s, NAVY_LINE);
  addPageIndicator(s, 14, CREAM_DIM);

  s.addText("WHAT TO WATCH NEXT", {
    x: M + 0.15,
    y: 1.55,
    w: 12,
    h: 0.32,
    fontFace: FONT_SANS,
    fontSize: 13,
    color: CORAL,
    charSpacing: 3,
    margin: 0,
  });
  s.addText("Open the product.\nWe will walk it live.", {
    x: M + 0.15,
    y: 2.05,
    w: 12,
    h: 1.7,
    fontFace: FONT_HEAD,
    fontSize: 40,
    color: CREAM,
    bold: true,
    margin: 0,
  });

  const close = [
    ["A clerk", "collects a walk-in fee"],
    ["A teacher", "marks a section and checks in"],
    ["A parent", "sees only their child"],
    ["A principal", "sees the whole school"],
  ];
  close.forEach((c, i) => {
    const x = M + 0.15 + i * 3.05;
    s.addText(c[0], {
      x,
      y: 4.15,
      w: 2.9,
      h: 0.32,
      fontFace: FONT_SANS,
      fontSize: 13,
      color: CORAL,
      charSpacing: 1.4,
      margin: 0,
    });
    s.addText(c[1], {
      x,
      y: 4.5,
      w: 2.9,
      h: 0.7,
      fontFace: FONT_SANS,
      fontSize: 16,
      color: CREAM,
      margin: 0,
    });
  });

  s.addText("EduX  ·  Built for the school day, not a brochure.", {
    x: M + 0.15,
    y: 6.35,
    w: 11,
    h: 0.3,
    fontFace: FONT_SANS,
    fontSize: 14,
    color: CREAM_DIM,
    margin: 0,
  });
}

pres.writeFile({
  fileName: `${__dirname}/../EduX-Module-Highlights.pptx`,
}).then(() => {
  console.log("Wrote docs/EduX-Module-Highlights.pptx");
});
