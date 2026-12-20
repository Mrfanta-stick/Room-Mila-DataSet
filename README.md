<p align="center">
  <img src="./public/readme-banner.svg" alt="Room Mila? — NSUT Dwarka free-room finder banner" width="100%" />
</p>

# Room Mila? Contributor's Guide

This repository stores the public timetable data used by **Room Mila?**. App builds pull these files directly, validate them, and reject any broken JSON or invalid IDs.

## Files

All dataset files live inside `data/` (keep the exact filenames):

- `data/rooms.json` — list of classrooms and labs
- `data/timeslot.json` — period IDs and 1-hour time ranges
- `data/master_timetable.json` — weekly schedules grouped by `year`, `semester`, and `batch`

---

## How to Add Your Batch's Timetable

1. **Check `data/rooms.json`:** Make sure every room and lab in your schedule already exists. Add any missing room first.
2. **Check `data/timeslot.json`:** Use the existing `slot_id` integers (`1`–`10`). Do not edit or renumber existing slots.
3. **Edit `data/master_timetable.json`:** Find the matching `year` and `semester` object (or add a new one), then add your batch object under its `timetable` array.
4. **Open a Pull Request:** Briefly state which year, semester, and batch you added or updated. Attach or link the official timetable if available.

---

## File Formats

### 1. `data/rooms.json`

JSON array of room objects:

```json
[
  { "room_id": "5116", "raw_label": "116/V", "block": "Block 5", "type": "CLASSROOM" },
  { "room_id": "5012", "raw_label": "5012", "block": "Block 5", "type": "LAB" }
]
```

| Field | Required | Rules |
| :--- | :--- | :--- |
| `room_id` | Yes | Unique, non-empty string (1–32 chars). Use letters, numbers, hyphens, or spaces only (no `/` or special symbols—put labels like `116/V` in `raw_label`). |
| `raw_label` | Yes | Non-empty string showing the label printed on the official timetable (e.g. `"116/V"`, `"110/8A"`). |
| `block` | Yes | Non-empty block name matching existing entries (e.g. `"Block 4"`, `"Block 5"`, `"Block 8A"`). |
| `type` | Yes | Must be `"CLASSROOM"` or `"LAB"`. |

---

### 2. `data/timeslot.json`

JSON array of 1-hour period objects:

```json
[
  { "slot_id": 1, "start_time": "08:00", "end_time": "09:00", "label": "08:00 - 09:00" },
  { "slot_id": 2, "start_time": "09:00", "end_time": "10:00", "label": "09:00 - 10:00" }
]
```

| Slot ID | Time Range |
| :--- | :--- |
| `1` | `08:00 - 09:00` |
| `2` | `09:00 - 10:00` |
| `3` | `10:00 - 11:00` |
| `4` | `11:00 - 12:00` |
| `5` | `12:00 - 13:00` |
| `6` | `13:00 - 14:00` |
| `7` | `14:00 - 15:00` |
| `8` | `15:00 - 16:00` |
| `9` | `16:00 - 17:00` |
| `10` | `17:00 - 18:00` |

Do not change existing `slot_id` mappings unless campus timings change globally.

---

### 3. `data/master_timetable.json`

JSON array grouped by `year` and `semester`:

```json
[
  {
    "year": 2,
    "semester": 3,
    "timetable": [
      {
        "batch": "CSAI 2",
        "schedule": [
          {
            "day": "MON",
            "slot_id": 3,
            "course_code": "CAMTC305",
            "room_id": "5116",
            "instructor": "Maths Dept",
            "type": "THEORY"
          },
          {
            "day": "MON",
            "slot_id": 9,
            "course_code": "CACSC301",
            "room_id": "5012",
            "instructor": "Dr. Veenu",
            "type": "LAB"
          },
          {
            "day": "MON",
            "slot_id": 10,
            "course_code": "CACSC301",
            "room_id": "5012",
            "instructor": "Dr. Veenu",
            "type": "LAB"
          }
        ]
      }
    ]
  }
]
```

#### Year / Semester entry
| Field | Required | Rules |
| :--- | :--- | :--- |
| `year` | Yes | Positive integer (e.g. `1`, `2`, `3`, `4`). |
| `semester` | Yes | Positive integer (e.g. `1`–`8`). |
| `timetable` | Yes | Array of batch objects. |

#### Batch object
| Field | Required | Rules |
| :--- | :--- | :--- |
| `batch` | Yes | Unique within the same `year` + `semester` (max 40 chars, e.g. `"CSE 1"`, `"CSAI 2"`, `"CSDS"`). |
| `schedule` | Yes | Array of class slot objects. |

#### Schedule item
| Field | Required | Rules |
| :--- | :--- | :--- |
| `day` | Yes | Uppercase 3-letter code only: `"MON"`, `"TUE"`, `"WED"`, `"THU"`, or `"FRI"`. |
| `slot_id` | Yes | Positive integer that exists in `data/timeslot.json` (`1`–`10`). |
| `room_id` | Yes | Exact string matching an existing `room_id` in `data/rooms.json`. |
| `course_code` | Yes | Non-empty string (max 32 chars, e.g. `"CACSC301"`). |
| `instructor` | Yes | Non-empty string (max 80 chars, e.g. `"Dr. Veenu"`). |
| `type` | Yes | Non-empty uppercase string: `"THEORY"`, `"LAB"`, or `"TUTORIAL"`. |

---

## Formatting Rules

- **Multi-hour classes:** Enter one object per 1-hour slot. A 2-hour lab from `16:00 - 18:00` needs two entries: `slot_id: 9` and `slot_id: 10`.
- **Consistent instructor names:** Reuse the exact spelling already in `master_timetable.json` (for example, `"Prof. Sushama Nagpal"` everywhere rather than mixing `"Sushama Nagpal"` and `"Prof S. Nagpal"`). The Find My Teacher view groups classes by exact instructor name.
- **No duplicate rooms or batches:** Do not add the same `room_id` twice in `rooms.json`, or the same `batch` twice under the same `year` and `semester`.
- **Valid JSON only:** Use double quotes for all keys and strings, no comments, and no trailing commas after the last item in an array or object.
- **No free slots needed:** Only list scheduled classes. Empty periods are automatically treated as free.
- **Keep `room_id` and `raw_label` consistent:** If a room is written `116/V` on the PDF, keep `raw_label` as `"116/V"` and use `"5116"` as `room_id`. Avoid slashes in `room_id` so live room bookings/cancellations keep working.

---

## Before Opening a Pull Request

- [ ] JSON parses cleanly with no syntax errors or trailing commas.
- [ ] Every `room_id` used in `master_timetable.json` exists in `data/rooms.json`.
- [ ] Every `room_id` uses only letters, numbers, hyphens, or spaces (max 32 chars).
- [ ] Every `slot_id` exists in `data/timeslot.json`.
- [ ] Every `day` is one of `MON`, `TUE`, `WED`, `THU`, `FRI`.
- [ ] Two-hour labs and tutorials are split into two consecutive `slot_id` entries.
- [ ] Instructor names match existing entries for the same professor where possible.
- [ ] No duplicate `batch` entries inside the same `year` and `semester`.
