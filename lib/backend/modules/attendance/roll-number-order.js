function rollText(value) {
  if (value == null) return "";
  return String(value).trim();
}

/** Roll numbers are stored as text. "2" must come before "10". Blank rolls go last. */
export function compareRollNumbers(left, right) {
  const a = rollText(left);
  const b = rollText(right);
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const byNumber = a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  if (byNumber !== 0) return byNumber;
  return a.localeCompare(b);
}

export function sortRegisterStudents(rows) {
  return [...rows].sort((left, right) => {
    const byRoll = compareRollNumbers(left?.rollNumber, right?.rollNumber);
    if (byRoll !== 0) return byRoll;
    const leftName = left?.studentName == null ? "" : String(left.studentName);
    const rightName = right?.studentName == null ? "" : String(right.studentName);
    return leftName.localeCompare(rightName, undefined, { sensitivity: "base" });
  });
}
