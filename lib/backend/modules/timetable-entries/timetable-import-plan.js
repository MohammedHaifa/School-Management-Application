import {
  formatClock,
  gradeMatchKeys,
  isCombinedSection,
  isElectiveLabel,
  labelsShareKey,
  parseClock,
  parseDay,
  parseYes,
  periodKind,
  sectionMatchKeys,
  splitGradeSection,
  subjectAliasKey,
  text,
} from "../../../timetable/import-format.js"

function emptyCreates() {
  return {
    structures: [],
    periods: [],
    periodSortUpdates: [],
    subjects: [],
    subjectGradeAdds: [],
    sectionSubjects: [],
    capabilities: [],
    capabilityUpdates: [],
    assignments: [],
    assignmentUpdates: [],
    availability: [],
    availabilityFlips: [],
    entries: [],
    entryTeacherFills: [],
    sectionUpdates: [],
  }
}

function fileError(message) {
  return {
    fileError: message,
    academicYearId: null,
    academicYear: null,
    summary: emptySummary(),
    skipped: [],
    notes: [],
    bells: [],
    creates: emptyCreates(),
  }
}

function emptySummary() {
  return {
    rows: 0,
    ready: 0,
    skipped: 0,
    unchanged: 0,
    writes: 0,
    structures: 0,
    periods: 0,
    subjects: 0,
    sectionSubjects: 0,
    capabilities: 0,
    assignments: 0,
    availabilityWindows: 0,
    entries: 0,
    sectionsAttached: 0,
    sectionInCharge: 0,
  }
}

function personKey(value) {
  return text(value).toLowerCase()
}

function rangesOverlap(start, end, otherStart, otherEnd) {
  return start < otherEnd && end > otherStart
}

function countWrites(creates) {
  return (
    creates.structures.length +
    creates.periods.length +
    creates.periodSortUpdates.length +
    creates.subjects.length +
    creates.subjectGradeAdds.length +
    creates.sectionSubjects.length +
    creates.capabilities.length +
    creates.capabilityUpdates.length +
    creates.assignments.length +
    creates.assignmentUpdates.length +
    creates.availability.length +
    creates.availabilityFlips.length +
    creates.entries.length +
    creates.entryTeacherFills.length +
    creates.sectionUpdates.length
  )
}

function unusedName(base, taken) {
  const clean = (base || "Imported bell").slice(0, 80).trim() || "Imported bell"
  if (!taken.has(clean.toLowerCase())) {
    taken.add(clean.toLowerCase())
    return clean
  }
  let suffix = 2
  while (taken.has(`${clean} ${suffix}`.toLowerCase())) suffix += 1
  const name = `${clean} ${suffix}`.slice(0, 80)
  taken.add(name.toLowerCase())
  return name
}

function bellTitle(grades, firstStart) {
  const names = [...new Set(grades.map((grade) => grade.gradeName))]
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
  if (names.length === 1) return `Grade ${names[0]}`
  if (names.length > 0 && names.length <= 4) return `Grades ${names.join(", ")}`
  return `Imported bell ${formatClock(firstStart)}`
}

function findPeriod(list, filePeriod) {
  const byName = list.find((period) => period.name.toLowerCase() === filePeriod.name.toLowerCase())
  if (byName) {
    if (byName.start === filePeriod.start && byName.end === filePeriod.end) return { period: byName }
    return {
      error: `Period ${filePeriod.name} is already ${formatClock(byName.start)}-${formatClock(byName.end)} on this bell.`,
    }
  }
  const byTime = list.find((period) => period.start === filePeriod.start && period.end === filePeriod.end)
  if (byTime) return { period: byTime }
  const overlap = list.find((period) => rangesOverlap(period.start, period.end, filePeriod.start, filePeriod.end))
  if (overlap) {
    return {
      error: `${filePeriod.name} (${formatClock(filePeriod.start)}-${formatClock(filePeriod.end)}) overlaps ${overlap.name} (${formatClock(overlap.start)}-${formatClock(overlap.end)}).`,
    }
  }
  return { add: true }
}

function containsAll(list, filePeriods) {
  if (!list.length || !filePeriods.length) return false
  return filePeriods.every((filePeriod) => {
    const byName = list.find((period) => period.name.toLowerCase() === filePeriod.name.toLowerCase())
    if (byName) return byName.start === filePeriod.start && byName.end === filePeriod.end
    return list.some((period) => period.start === filePeriod.start && period.end === filePeriod.end)
  })
}

function signatureOf(periods) {
  return periods
    .map((period) => `${period.name.toLowerCase()}|${period.start}|${period.end}|${period.type}`)
    .sort()
    .join(";")
}

/**
 * Plan every record a timetable CSV will create. Pure: pass the school catalog in.
 * Breaks become periods only. Capability, assignment, and availability are filled
 * for each class row that can be placed. Clashes and unknown people are skipped.
 */
export function planTimetableImport(rawRows, catalog = {}) {
  if (!catalog.academicYear) return fileError("Academic year not found.")
  if (catalog.academicYear.status !== "active") {
    return fileError("Choose the active academic year. Teacher assignments can only be added to an active year.")
  }

  const courses = catalog.courses ?? []
  const grades = catalog.grades ?? []
  const sections = catalog.sections ?? []
  const subjects = catalog.subjects ?? []
  const teachers = catalog.teachers ?? []
  const structures = catalog.structures ?? []
  const periods = catalog.periods ?? []
  const sectionSubjects = catalog.sectionSubjects ?? []
  const capabilities = catalog.capabilities ?? []
  const assignments = catalog.assignments ?? []
  const availability = catalog.availability ?? []
  const entries = catalog.entries ?? []

  const gradeById = new Map(grades.map((grade) => [grade.id, grade]))
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const teachersByCode = new Map()
  const teachersByName = new Map()
  for (const teacher of teachers) {
    const code = personKey(teacher.employeeCode)
    const name = personKey(teacher.fullName)
    if (code) {
      const list = teachersByCode.get(code) || []
      list.push(teacher)
      teachersByCode.set(code, list)
    }
    if (name) {
      const list = teachersByName.get(name) || []
      list.push(teacher)
      teachersByName.set(name, list)
    }
  }

  const skipped = new Map()
  const drafts = []

  for (const raw of rawRows || []) {
    const parsed = parseDraft(raw, { courses, grades, sections, gradeById })
    if (parsed.skip) skipped.set(parsed.row, parsed.skip)
    else drafts.push(parsed.draft)
  }

  const draftsBySection = new Map()
  for (const draft of drafts) {
    const list = draftsBySection.get(draft.section.id) || []
    list.push(draft)
    draftsBySection.set(draft.section.id, list)
  }

  const periodsBySection = new Map()
  for (const [sectionId, sectionDrafts] of draftsBySection) {
    periodsBySection.set(sectionId, collectPeriods(sectionDrafts, skipped))
  }

  const working = new Map()
  for (const structure of structures) {
    working.set(
      structure.id,
      periods
        .filter((period) => period.structureId === structure.id)
        .map((period) => ({
          id: period.id,
          name: period.name,
          start: period.startTime,
          end: period.endTime,
          type: period.type,
          sortOrder: period.sortOrder ?? 0,
          isNew: false,
        })),
    )
  }

  const creates = emptyCreates()
  const takenNames = new Set(structures.map((structure) => structure.name.toLowerCase()))
  const structureNameByToken = new Map(structures.map((structure) => [structure.id, structure.name]))
  const bound = []
  const unbound = []

  for (const [sectionId, sectionPeriods] of periodsBySection) {
    if (sectionPeriods.length === 0) continue
    const section = sectionById.get(sectionId)
    if (section.structureId) bound.push({ section, periods: sectionPeriods })
    else unbound.push({ section, periods: sectionPeriods })
  }

  for (const item of bound) {
    const list = working.get(item.section.structureId) || []
    working.set(item.section.structureId, list)
    const added = []
    for (const filePeriod of item.periods) {
      const fit = findPeriod(list, filePeriod)
      if (fit.error) {
        for (const draft of filePeriod.rows) skipped.set(draft.row, fit.error)
        continue
      }
      if (fit.period) {
        filePeriod.ref = fit.period
        continue
      }
      const created = {
        key: `p:${item.section.structureId}:${filePeriod.name.toLowerCase()}`,
        name: filePeriod.name,
        start: filePeriod.start,
        end: filePeriod.end,
        type: filePeriod.type,
        sortOrder: 0,
        isNew: true,
      }
      list.push(created)
      added.push(created)
      filePeriod.ref = created
    }
    if (added.length > 0) {
      renumber(list, creates)
      for (const period of added) {
        creates.periods.push({
          key: period.key,
          structureId: item.section.structureId,
          name: period.name,
          type: period.type,
          startTime: period.start,
          endTime: period.end,
          sortOrder: period.sortOrder,
        })
      }
    }
  }

  const groups = new Map()
  for (const item of unbound) {
    const key = signatureOf(item.periods)
    const group = groups.get(key) || []
    group.push(item)
    groups.set(key, group)
  }

  for (const group of groups.values()) {
    const filePeriods = group[0].periods
    let host = null
    let hostSize = Infinity
    for (const [token, list] of working) {
      if (!containsAll(list, filePeriods)) continue
      if (list.length < hostSize) {
        host = token
        hostSize = list.length
      }
    }

    let structureToken = host
    let createdStructure = false
    if (!structureToken) {
      const gradesInGroup = group.map((item) => gradeById.get(item.section.gradeId)).filter(Boolean)
      const earliest = Math.min(...filePeriods.map((period) => period.start))
      const name = unusedName(bellTitle(gradesInGroup, earliest), takenNames)
      structureToken = `s:${signatureOf(filePeriods)}:${name.toLowerCase()}`
      const list = []
      filePeriods
        .slice()
        .sort((left, right) => left.start - right.start || left.name.localeCompare(right.name))
        .forEach((filePeriod, index) => {
          const period = {
            key: `p:${structureToken}:${filePeriod.name.toLowerCase()}`,
            name: filePeriod.name,
            start: filePeriod.start,
            end: filePeriod.end,
            type: filePeriod.type,
            sortOrder: index,
            isNew: true,
          }
          list.push(period)
          filePeriod.ref = period
        })
      // Every section in the group shares the same period objects only for the first.
      // Point the other sections' periods at the same refs by signature identity.
      for (const item of group.slice(1)) {
        for (const filePeriod of item.periods) {
          filePeriod.ref = list.find((period) => period.name.toLowerCase() === filePeriod.name.toLowerCase())
        }
      }
      working.set(structureToken, list)
      structureNameByToken.set(structureToken, name)
      createdStructure = true
      creates.structures.push({
        key: structureToken,
        name,
        periods: list.map((period) => ({
          key: period.key,
          name: period.name,
          type: period.type,
          startTime: period.start,
          endTime: period.end,
          sortOrder: period.sortOrder,
        })),
      })
    } else if (!structureNameByToken.has(structureToken)) {
      structureNameByToken.set(structureToken, structures.find((structure) => structure.id === structureToken)?.name || "Bell")
    }

    if (!createdStructure) {
      const list = working.get(structureToken)
      for (const item of group) {
        for (const filePeriod of item.periods) {
          const fit = findPeriod(list, filePeriod)
          filePeriod.ref = fit.period
        }
      }
    }

    for (const item of group) {
      if (String(structureToken).startsWith("s:")) {
        rememberSectionUpdate(creates, item.section.id, { structureKey: structureToken })
      } else {
        rememberSectionUpdate(creates, item.section.id, { structureId: structureToken })
      }
    }
  }

  for (const draft of drafts) {
    if (draft.entryBlocker && !skipped.has(draft.row)) skipped.set(draft.row, draft.entryBlocker)
  }

  const sectionBucket = new Map()
  const teacherBucket = new Map()
  const roomBucket = new Map()
  const pushBucket = (bucket, key, value) => {
    const list = bucket.get(key) || []
    list.push(value)
    bucket.set(key, list)
  }

  for (const entry of entries) {
    if (entry.startTime == null || entry.endTime == null || !entry.sectionId) continue
    const grade = gradeById.get(sectionById.get(entry.sectionId)?.gradeId)
    const sectionLabel = `${grade?.gradeName ?? ""} ${sectionById.get(entry.sectionId)?.sectionName ?? ""}`.trim()
    const slot = {
      start: entry.startTime,
      end: entry.endTime,
      sectionId: entry.sectionId,
      sectionLabel,
      subjectId: entry.subjectId,
      subjectKey: null,
      subjectName: entry.subjectName || "a subject",
      teacherId: entry.teacherId || null,
      teacherName: entry.teacherName || null,
      entryId: entry.id,
    }
    pushBucket(sectionBucket, `${entry.sectionId}|${entry.dayOfWeek}`, slot)
    if (slot.teacherId) pushBucket(teacherBucket, `${slot.teacherId}|${entry.dayOfWeek}`, slot)
    if (entry.room) pushBucket(roomBucket, `${personKey(entry.room)}|${entry.dayOfWeek}`, slot)
  }

  const accepted = []
  const outcome = new Map()

  for (const draft of drafts) {
    if (draft.kind !== "class") continue
    if (skipped.has(draft.row)) continue
    const filePeriod = periodForDraft(draft, periodsBySection)
    if (!filePeriod?.ref) {
      skipped.set(draft.row, "This period could not be placed on a bell.")
      continue
    }

    const teacherResult = resolveTeacher(draft.teacherText, teachersByCode, teachersByName)
    if (teacherResult.error) {
      skipped.set(draft.row, teacherResult.error)
      continue
    }
    const teacher = teacherResult.teacher
    if (teacher.employeeType !== "teacher") {
      skipped.set(draft.row, `${teacher.fullName} is not teaching staff. Use the teacher's name or employee code.`)
      continue
    }
    if (teacher.status !== "active") {
      skipped.set(draft.row, `${teacher.fullName} is not active.`)
      continue
    }

    const subjectRef = resolveSubject(draft, subjects, creates)
    const sectionKey = `${draft.section.id}|${draft.day}`
    const sectionHits = sectionBucket.get(sectionKey) || []
    const sectionHit = sectionHits.find((slot) => rangesOverlap(slot.start, slot.end, draft.start, draft.end))
    if (sectionHit) {
      const sameSubject = sameSubjectRef(sectionHit, subjectRef)
      if (sameSubject && (sectionHit.teacherId == null || sectionHit.teacherId === teacher.id)) {
        if (sectionHit.teacherId == null) {
          const assignmentRef = ensureAssignment(creates, sectionSubjects, assignments, teacher, subjectRef, draft)
          creates.entryTeacherFills.push({
            id: sectionHit.entryId,
            assignmentId: assignmentRef.id || null,
            assignmentKey: assignmentRef.key || null,
          })
          sectionHit.teacherId = teacher.id
          sectionHit.teacherName = teacher.fullName
          pushBucket(teacherBucket, `${teacher.id}|${draft.day}`, sectionHit)
          outcome.set(draft.row, "ready")
          accepted.push(lesson(draft, teacher, subjectRef))
        } else {
          outcome.set(draft.row, "unchanged")
          accepted.push(lesson(draft, teacher, subjectRef))
        }
      } else {
        const who = sectionHit.teacherName ? ` with ${sectionHit.teacherName}` : ""
        skipped.set(
          draft.row,
          `${sectionLabel(draft)} already has ${sectionHit.subjectName}${who} at this time.`,
        )
      }
      continue
    }

    const teacherHits = teacherBucket.get(`${teacher.id}|${draft.day}`) || []
    const teacherHit = teacherHits.find((slot) => rangesOverlap(slot.start, slot.end, draft.start, draft.end))
    if (teacherHit) {
      skipped.set(draft.row, `${teacher.fullName} is already teaching ${teacherHit.sectionLabel} at this time.`)
      continue
    }

    if (draft.room) {
      const roomHits = roomBucket.get(`${personKey(draft.room)}|${draft.day}`) || []
      const roomHit = roomHits.find((slot) => rangesOverlap(slot.start, slot.end, draft.start, draft.end))
      if (roomHit && roomHit.sectionId !== draft.section.id) {
        skipped.set(draft.row, `Room ${draft.room} is already used by ${roomHit.sectionLabel} at this time.`)
        continue
      }
    }

    const assignmentRef = ensureAssignment(creates, sectionSubjects, assignments, teacher, subjectRef, draft)
    const slot = {
      start: draft.start,
      end: draft.end,
      sectionId: draft.section.id,
      sectionLabel: sectionLabel(draft),
      subjectId: subjectRef.id || null,
      subjectKey: subjectRef.key || null,
      subjectName: subjectRef.name,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
    }
    pushBucket(sectionBucket, sectionKey, slot)
    pushBucket(teacherBucket, `${teacher.id}|${draft.day}`, slot)
    if (draft.room) pushBucket(roomBucket, `${personKey(draft.room)}|${draft.day}`, slot)

    creates.entries.push({
      dayOfWeek: draft.day,
      periodId: filePeriod.ref.id || null,
      periodKey: filePeriod.ref.key || null,
      sectionSubjectId: assignmentRef.sectionSubjectId || null,
      sectionSubjectKey: assignmentRef.sectionSubjectKey || null,
      assignmentId: assignmentRef.id || null,
      assignmentKey: assignmentRef.key || null,
      room: draft.room || null,
    })
    outcome.set(draft.row, "ready")
    accepted.push(lesson(draft, teacher, subjectRef))
  }

  for (const draft of drafts) {
    if (draft.kind === "class" || skipped.has(draft.row) || outcome.has(draft.row)) continue
    const filePeriod = periodForDraft(draft, periodsBySection)
    if (!filePeriod?.ref) {
      skipped.set(draft.row, "This period could not be placed on a bell.")
      continue
    }
    outcome.set(draft.row, filePeriod.ref.isNew ? "ready" : "unchanged")
  }

  ensureCapabilities(creates, capabilities, accepted)
  ensureAvailability(creates, availability, accepted)
  ensureClassTeachers(creates, accepted, sectionById, gradeById)

  for (const draft of drafts) {
    if (!skipped.has(draft.row) && !outcome.has(draft.row)) {
      skipped.set(draft.row, "This row could not be placed.")
    }
  }

  const ready = [...outcome.values()].filter((value) => value === "ready").length
  const unchanged = [...outcome.values()].filter((value) => value === "unchanged").length
  const summary = {
    rows: (rawRows || []).length,
    ready,
    skipped: skipped.size,
    unchanged,
    writes: countWrites(creates),
    structures: creates.structures.length,
    periods: creates.periods.length + creates.structures.reduce((sum, structure) => sum + structure.periods.length, 0),
    subjects: creates.subjects.length,
    sectionSubjects: creates.sectionSubjects.length,
    capabilities: creates.capabilities.length,
    assignments: creates.assignments.length,
    availabilityWindows: creates.availability.length + creates.availabilityFlips.length,
    entries: creates.entries.length + creates.entryTeacherFills.length,
    sectionsAttached: creates.sectionUpdates.filter((update) => update.structureId || update.structureKey).length,
    sectionInCharge: creates.sectionUpdates.filter((update) => update.sectionInChargeId).length,
  }

  if (summary.ready + summary.unchanged + summary.skipped !== summary.rows) {
    throw new Error("Timetable import lost a row while planning.")
  }

  const skippedRows = [...skipped.entries()]
    .map(([row, message]) => ({ row, message }))
    .sort((left, right) => left.row - right.row)

  return {
    fileError: null,
    academicYearId: catalog.academicYear.id,
    academicYear: { id: catalog.academicYear.id, name: catalog.academicYear.name },
    summary,
    skipped: skippedRows,
    notes: creates.notes || [],
    bells: buildBells(periodsBySection, sectionById, gradeById, structureNameByToken, creates),
    creates,
  }
}

export function toImportView(plan) {
  if (plan.fileError) return { fileError: plan.fileError }
  return {
    academicYear: plan.academicYear,
    summary: plan.summary,
    skipped: plan.skipped.slice(0, 200),
    skippedCount: plan.skipped.length,
    notes: plan.notes,
    bells: plan.bells,
  }
}

function parseDraft(raw, lookup) {
  const row = Number(raw?.row) || 0
  const split = splitGradeSection(raw?.grade, raw?.section)
  const dayResult = parseDay(raw?.day)
  const start = parseClock(raw?.start_time)
  const end = parseClock(raw?.end_time)
  const periodName = text(raw?.period)
  const subjectText = text(raw?.subject)
  const teacherText = text(raw?.teacher)
  const room = text(raw?.room)
  const kind = periodKind(subjectText, periodName)

  if (!split.grade) return { row, skip: "Grade is required." }
  if (!split.section) return { row, skip: "Section is required. Put the section in its own column, or write the class as 7A." }
  if (isCombinedSection(split.section)) {
    return { row, skip: `Section "${split.section}" looks like two sections sharing a period. Enter those periods by hand.` }
  }
  if (dayResult.error) return { row, skip: dayResult.error }
  if (!periodName) return { row, skip: "Period is required." }
  if (periodName.length > 40) return { row, skip: "Period name is too long." }
  if (start == null || end == null) return { row, skip: "Start time and end time are required, as HH:MM." }
  if (end <= start) return { row, skip: "End time must be after start time." }
  if (kind === "class" && !subjectText) return { row, skip: "Subject is required." }
  if (subjectText.length > 100) return { row, skip: "Subject name is too long." }

  const courseText = text(raw?.course)
  let gradeCandidates = lookup.grades.filter((grade) => labelsShareKey(grade.gradeName, split.grade, gradeMatchKeys))
  if (courseText) {
    const course = lookup.courses.find((item) => text(item.courseName).toLowerCase() === courseText.toLowerCase())
    if (!course) return { row, skip: `Course "${courseText}" was not found.` }
    gradeCandidates = gradeCandidates.filter((grade) => grade.courseId === course.id)
  }
  if (gradeCandidates.length === 0) {
    return { row, skip: `Grade "${split.grade}" was not found. Create the grade and section first.` }
  }
  if (gradeCandidates.length > 1) {
    return { row, skip: `Grade "${split.grade}" is in more than one course. Fill the course column.` }
  }
  const grade = gradeCandidates[0]
  const sectionCandidates = lookup.sections.filter(
    (section) => section.gradeId === grade.id && labelsShareKey(section.sectionName, split.section, sectionMatchKeys),
  )
  if (sectionCandidates.length === 0) {
    return { row, skip: `Section "${split.section}" was not found in grade ${grade.gradeName}. Create it first.` }
  }
  if (sectionCandidates.length > 1) {
    return { row, skip: `More than one section in grade ${grade.gradeName} matches "${split.section}".` }
  }

  let entryBlocker = null
  if (kind === "class" && isElectiveLabel(subjectText)) {
    entryBlocker = `Elective "${subjectText}" needs a student list. Set that period up by hand.`
  }

  return {
    draft: {
      row,
      section: sectionCandidates[0],
      grade,
      day: dayResult.day,
      periodName,
      start,
      end,
      kind,
      subjectText,
      teacherText,
      room,
      classTeacher: parseYes(raw?.class_teacher),
      entryBlocker,
    },
  }
}

function collectPeriods(sectionDrafts, skipped) {
  const byName = new Map()
  for (const draft of sectionDrafts) {
    if (skipped.has(draft.row)) continue
    const key = draft.periodName.toLowerCase()
    const type = draft.kind === "class" ? "class" : draft.kind
    const existing = byName.get(key)
    if (!existing) {
      byName.set(key, {
        name: draft.periodName,
        start: draft.start,
        end: draft.end,
        type,
        rows: [draft],
        ref: null,
      })
      continue
    }
    if (existing.start !== draft.start || existing.end !== draft.end) {
      skipped.set(
        draft.row,
        `Period ${draft.periodName} is ${formatClock(existing.start)}-${formatClock(existing.end)} earlier in this section and ${formatClock(draft.start)}-${formatClock(draft.end)} here.`,
      )
      continue
    }
    if (existing.type !== type) {
      skipped.set(draft.row, `${draft.periodName} is already a ${existing.type} period in this section.`)
      continue
    }
    existing.rows.push(draft)
  }

  const ordered = [...byName.values()].sort((left, right) => left.start - right.start)
  const accepted = []
  for (const period of ordered) {
    const hit = accepted.find((item) => rangesOverlap(item.start, item.end, period.start, period.end))
    if (hit) {
      for (const draft of period.rows) {
        skipped.set(
          draft.row,
          `${period.name} (${formatClock(period.start)}-${formatClock(period.end)}) overlaps ${hit.name} (${formatClock(hit.start)}-${formatClock(hit.end)}).`,
        )
      }
      continue
    }
    accepted.push(period)
  }
  return accepted
}

function renumber(list, creates) {
  const ordered = list.slice().sort((left, right) => left.start - right.start || left.name.localeCompare(right.name))
  ordered.forEach((period, index) => {
    if (period.id && period.sortOrder !== index) {
      creates.periodSortUpdates.push({ id: period.id, sortOrder: index })
    }
    period.sortOrder = index
  })
}

function rememberSectionUpdate(creates, sectionId, patch) {
  const current = creates.sectionUpdates.find((update) => update.sectionId === sectionId)
  if (current) Object.assign(current, patch)
  else creates.sectionUpdates.push({ sectionId, ...patch })
}

function periodForDraft(draft, periodsBySection) {
  const periods = periodsBySection.get(draft.section.id) || []
  return periods.find((period) => period.rows.includes(draft)) || null
}

function sectionLabel(draft) {
  return `${draft.grade.gradeName} ${draft.section.sectionName}`.trim()
}

function resolveTeacher(teacherText, teachersByCode, teachersByName) {
  const key = personKey(teacherText)
  if (!key) return { error: "Teacher is required for a class period." }
  const byCode = teachersByCode.get(key) || []
  if (byCode.length === 1) return { teacher: byCode[0] }
  if (byCode.length > 1) return { error: `More than one staff member uses code "${teacherText}".` }
  const byName = teachersByName.get(key) || []
  if (byName.length === 1) return { teacher: byName[0] }
  if (byName.length > 1) return { error: `More than one staff member is named "${teacherText}". Use the employee code.` }
  return { error: `No staff member matches "${teacherText}". Add them under Faculty, or use their full name or employee code.` }
}

function resolveSubject(draft, subjects, creates) {
  const alias = subjectAliasKey(draft.subjectText)
  const existing = subjects.find(
    (subject) => subject.courseId === draft.grade.courseId && subjectAliasKey(subject.subjectName) === alias,
  )
  if (existing) {
    if (!existing.isCommon && !(existing.applicableGradeIds || []).includes(draft.grade.id)) {
      const add = creates.subjectGradeAdds.find((item) => item.subjectId === existing.id)
      if (add) add.gradeIds.push(draft.grade.id)
      else creates.subjectGradeAdds.push({ subjectId: existing.id, gradeIds: [...(existing.applicableGradeIds || []), draft.grade.id] })
      existing.applicableGradeIds = [...(existing.applicableGradeIds || []), draft.grade.id]
    }
    return { id: existing.id, name: existing.subjectName, courseId: draft.grade.courseId, gradeId: draft.grade.id }
  }

  const key = `sub:${draft.grade.courseId}:${alias}`
  let planned = creates.subjects.find((subject) => subject.key === key)
  if (!planned) {
    planned = {
      key,
      courseId: draft.grade.courseId,
      subjectName: draft.subjectText,
      applicableGradeIds: [draft.grade.id],
    }
    creates.subjects.push(planned)
  } else if (!planned.applicableGradeIds.includes(draft.grade.id)) {
    planned.applicableGradeIds.push(draft.grade.id)
  }
  return { key, name: planned.subjectName, courseId: draft.grade.courseId, gradeId: draft.grade.id }
}

function sameSubjectRef(slot, subjectRef) {
  if (slot.subjectId && subjectRef.id) return slot.subjectId === subjectRef.id
  if (slot.subjectKey && subjectRef.key) return slot.subjectKey === subjectRef.key
  return false
}

function lesson(draft, teacher, subjectRef) {
  return {
    row: draft.row,
    teacherId: teacher.id,
    teacherName: teacher.fullName,
    subjectRef,
    sectionId: draft.section.id,
    gradeId: draft.grade.id,
    courseId: draft.grade.courseId,
    day: draft.day,
    start: draft.start,
    end: draft.end,
    classTeacher: draft.classTeacher,
    sectionLabel: sectionLabel(draft),
  }
}

function ensureSectionSubject(creates, sectionSubjects, sectionId, subjectRef) {
  if (subjectRef.id) {
    const existing = sectionSubjects.find((item) => item.sectionId === sectionId && item.subjectId === subjectRef.id)
    if (existing) return { id: existing.id }
  }
  const key = `ss:${sectionId}:${subjectRef.id || subjectRef.key}`
  let planned = creates.sectionSubjects.find((item) => item.key === key)
  if (!planned) {
    planned = {
      key,
      sectionId,
      subjectId: subjectRef.id || null,
      subjectKey: subjectRef.key || null,
    }
    creates.sectionSubjects.push(planned)
  }
  return { key }
}

function ensureAssignment(creates, sectionSubjectCatalog, assignments, teacher, subjectRef, draft) {
  const sectionSubjectRef = ensureSectionSubject(creates, sectionSubjectCatalog, draft.section.id, subjectRef)
  if (sectionSubjectRef.id) {
    const existing = assignments.find(
      (assignment) => assignment.teacherId === teacher.id && assignment.sectionSubjectId === sectionSubjectRef.id,
    )
    if (existing) {
      if (draft.classTeacher && existing.role !== "class_teacher") {
        creates.assignmentUpdates.push({ id: existing.id, role: "class_teacher" })
        existing.role = "class_teacher"
      }
      return {
        id: existing.id,
        sectionSubjectId: sectionSubjectRef.id,
        sectionSubjectKey: null,
      }
    }
  }
  const key = `as:${teacher.id}:${sectionSubjectRef.id || sectionSubjectRef.key}`
  let planned = creates.assignments.find((assignment) => assignment.key === key)
  if (!planned) {
    planned = {
      key,
      teacherId: teacher.id,
      sectionSubjectId: sectionSubjectRef.id || null,
      sectionSubjectKey: sectionSubjectRef.key || null,
      role: draft.classTeacher ? "class_teacher" : "subject_teacher",
    }
    creates.assignments.push(planned)
  } else if (draft.classTeacher) {
    planned.role = "class_teacher"
  }
  return {
    key,
    sectionSubjectId: sectionSubjectRef.id || null,
    sectionSubjectKey: sectionSubjectRef.key || null,
  }
}

function ensureCapabilities(creates, capabilities, accepted) {
  const groups = new Map()
  for (const item of accepted) {
    const token = `${item.teacherId}|${item.subjectRef.id || item.subjectRef.key}|${item.gradeId}`
    const group = groups.get(token) || { item, count: 0, classTeacher: false }
    group.count += 1
    group.classTeacher = group.classTeacher || item.classTeacher
    groups.set(token, group)
  }

  const countsByTeacher = new Map()
  for (const group of groups.values()) {
    const counts = countsByTeacher.get(group.item.teacherId) || []
    counts.push(group.count)
    countsByTeacher.set(group.item.teacherId, counts)
  }

  for (const group of groups.values()) {
    const { item } = group
    const counts = countsByTeacher.get(item.teacherId) || []
    const max = Math.max(...counts)
    const isPrimary = group.count === max && counts.filter((count) => count === max).length === 1
    if (item.subjectRef.id) {
      const existing = capabilities.find((capability) => {
        if (capability.teacherId !== item.teacherId || capability.subjectId !== item.subjectRef.id) return false
        if (capability.courseId && capability.courseId !== item.courseId) return false
        if (capability.gradeId && capability.gradeId !== item.gradeId) return false
        return true
      })
      if (existing) {
        if (group.classTeacher && !existing.canBeClassTeacher) {
          creates.capabilityUpdates.push({ id: existing.id, canBeClassTeacher: true })
          existing.canBeClassTeacher = true
        }
        continue
      }
    }
    const key = `cap:${item.teacherId}:${item.subjectRef.id || item.subjectRef.key}:${item.gradeId}`
    if (creates.capabilities.some((capability) => capability.key === key)) continue
    creates.capabilities.push({
      key,
      teacherId: item.teacherId,
      subjectId: item.subjectRef.id || null,
      subjectKey: item.subjectRef.key || null,
      courseId: item.courseId,
      gradeId: item.gradeId,
      isPrimary,
      canBeClassTeacher: group.classTeacher,
    })
  }
}

function ensureAvailability(creates, availability, accepted) {
  const windows = new Map()
  for (const item of accepted) {
    const key = `${item.teacherId}|${item.day}`
    const window = windows.get(key) || { teacherId: item.teacherId, dayOfWeek: item.day, startTime: item.start, endTime: item.end }
    window.startTime = Math.min(window.startTime, item.start)
    window.endTime = Math.max(window.endTime, item.end)
    windows.set(key, window)
  }
  for (const window of windows.values()) {
    const slots = availability.filter((slot) => slot.teacherId === window.teacherId && slot.dayOfWeek === window.dayOfWeek)
    const covering = slots.find((slot) => slot.isAvailable !== false && slot.startTime <= window.startTime && slot.endTime >= window.endTime)
    if (covering) continue
    const exact = slots.find((slot) => slot.startTime === window.startTime && slot.endTime === window.endTime)
    if (exact && exact.isAvailable === false) {
      creates.availabilityFlips.push({ id: exact.id })
      exact.isAvailable = true
      continue
    }
    creates.availability.push(window)
  }
}

function ensureClassTeachers(creates, accepted, sectionById, gradeById) {
  const bySection = new Map()
  for (const item of accepted) {
    if (!item.classTeacher) continue
    const set = bySection.get(item.sectionId) || new Set()
    set.add(item.teacherId)
    bySection.set(item.sectionId, set)
  }
  creates.notes = []
  for (const [sectionId, teacherIds] of bySection) {
    const section = sectionById.get(sectionId)
    const grade = gradeById.get(section?.gradeId)
    const label = `${grade?.gradeName ?? ""} ${section?.sectionName ?? ""}`.trim()
    if (teacherIds.size > 1) {
      creates.notes.push(`${label} has more than one class teacher in the file, so the section in-charge was not set.`)
      continue
    }
    const teacherId = [...teacherIds][0]
    if (!section?.sectionInChargeId) {
      rememberSectionUpdate(creates, sectionId, { sectionInChargeId: teacherId })
      continue
    }
    if (section.sectionInChargeId !== teacherId) {
      creates.notes.push(`${label} already has a class teacher, so that was left unchanged.`)
    }
  }
}

function buildBells(periodsBySection, sectionById, gradeById, structureNameByToken, creates) {
  const bells = new Map()
  for (const [sectionId, sectionPeriods] of periodsBySection) {
    const linked = sectionPeriods.filter((period) => period.ref)
    if (linked.length === 0) continue
    const token = linked[0].ref.structureToken || structureTokenForPeriod(linked[0].ref, creates, sectionById.get(sectionId))
    if (!token) continue
    const section = sectionById.get(sectionId)
    const grade = gradeById.get(section.gradeId)
    const bell = bells.get(token) || {
      name: structureNameByToken.get(token) || "Bell",
      created: String(token).startsWith("s:"),
      sections: [],
      periods: [],
    }
    const label = `${grade?.gradeName ?? ""} ${section.sectionName}`.trim()
    if (!bell.sections.includes(label)) bell.sections.push(label)
    for (const period of linked) {
      const labelText = `${period.name} ${formatClock(period.start)}-${formatClock(period.end)}`
      if (!bell.periods.includes(labelText)) bell.periods.push(labelText)
    }
    bells.set(token, bell)
  }
  return [...bells.values()]
}

function structureTokenForPeriod(ref, creates, section) {
  if (ref.structureToken) return ref.structureToken
  if (section?.structureId && !String(section.structureId).startsWith("s:")) {
    const added = creates.periods.find((period) => period.key === ref.key)
    if (added?.structureId) return added.structureId
    if (ref.id) return section.structureId
    return section.structureId
  }
  const owned = creates.structures.find((structure) => structure.periods.some((period) => period.key === ref.key))
  return owned?.key || section?.structureId || null
}


