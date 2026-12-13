import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VALID_DAYS = new Set(['MON', 'TUE', 'WED', 'THU', 'FRI']);
const VALID_ROOM_TYPES = new Set(['CLASSROOM', 'LAB']);

export function validateDataset({ rooms, timeslots, masterTimetable }) {
  const errors = [];

  // 1. Validate rooms.json
  const roomIds = new Set();
  if (!Array.isArray(rooms) || rooms.length === 0) {
    errors.push('rooms.json must be a non-empty JSON array.');
  } else {
    rooms.forEach((room, i) => {
      const prefix = `rooms.json[${i}]`;
      if (!room || typeof room !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (typeof room.room_id !== 'string' || !room.room_id.trim()) {
        errors.push(`${prefix}.room_id must be a non-empty string.`);
      } else if (roomIds.has(room.room_id)) {
        errors.push(`${prefix}.room_id "${room.room_id}" is duplicated.`);
      } else {
        roomIds.add(room.room_id);
      }
      if (typeof room.raw_label !== 'string' || !room.raw_label.trim()) {
        errors.push(`${prefix}.raw_label must be a non-empty string.`);
      }
      if (typeof room.block !== 'string' || !room.block.trim()) {
        errors.push(`${prefix}.block must be a non-empty string.`);
      }
      if (
        typeof room.type !== 'string' ||
        !VALID_ROOM_TYPES.has(room.type.toUpperCase())
      ) {
        errors.push(
          `${prefix}.type must be "CLASSROOM" or "LAB" (got "${room.type}").`
        );
      }
    });
  }

  // 2. Validate timeslot.json
  const slotIds = new Set();
  if (!Array.isArray(timeslots) || timeslots.length === 0) {
    errors.push('timeslot.json must be a non-empty JSON array.');
  } else {
    timeslots.forEach((slot, i) => {
      const prefix = `timeslot.json[${i}]`;
      if (!slot || typeof slot !== 'object') {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      if (!Number.isInteger(slot.slot_id) || slot.slot_id <= 0) {
        errors.push(`${prefix}.slot_id must be a positive integer.`);
      } else if (slotIds.has(slot.slot_id)) {
        errors.push(`${prefix}.slot_id ${slot.slot_id} is duplicated.`);
      } else {
        slotIds.add(slot.slot_id);
      }
      for (const field of ['start_time', 'end_time', 'label']) {
        if (typeof slot[field] !== 'string' || !slot[field].trim()) {
          errors.push(`${prefix}.${field} must be a non-empty string.`);
        }
      }
    });
  }

  // 3. Validate master_timetable.json
  if (!Array.isArray(masterTimetable) || masterTimetable.length === 0) {
    errors.push('master_timetable.json must be a non-empty JSON array.');
  } else {
    masterTimetable.forEach((entry, i) => {
      const entryPrefix = `master_timetable.json[${i}]`;
      if (!entry || typeof entry !== 'object') {
        errors.push(`${entryPrefix} must be an object.`);
        return;
      }
      if (!Number.isInteger(entry.year) || entry.year <= 0) {
        errors.push(`${entryPrefix}.year must be a positive integer.`);
      }
      if (!Number.isInteger(entry.semester) || entry.semester <= 0) {
        errors.push(`${entryPrefix}.semester must be a positive integer.`);
      }
      if (!Array.isArray(entry.timetable)) {
        errors.push(`${entryPrefix}.timetable must be an array.`);
        return;
      }

      const seenBatches = new Set();
      entry.timetable.forEach((batchEntry, j) => {
        const batchPrefix = `${entryPrefix}.timetable[${j}]`;
        if (!batchEntry || typeof batchEntry !== 'object') {
          errors.push(`${batchPrefix} must be an object.`);
          return;
        }
        if (typeof batchEntry.batch !== 'string' || !batchEntry.batch.trim()) {
          errors.push(`${batchPrefix}.batch must be a non-empty string.`);
        } else if (seenBatches.has(batchEntry.batch)) {
          errors.push(
            `${batchPrefix}.batch "${batchEntry.batch}" is duplicated in Year ${entry.year} Sem ${entry.semester}.`
          );
        } else {
          seenBatches.add(batchEntry.batch);
        }

        if (!Array.isArray(batchEntry.schedule)) {
          errors.push(`${batchPrefix}.schedule must be an array.`);
          return;
        }

        batchEntry.schedule.forEach((item, k) => {
          const itemPrefix = `${batchPrefix} (${batchEntry.batch ?? '?'}) schedule[${k}]`;
          if (!item || typeof item !== 'object') {
            errors.push(`${itemPrefix} must be an object.`);
            return;
          }
          if (typeof item.day !== 'string' || !VALID_DAYS.has(item.day)) {
            errors.push(
              `${itemPrefix}.day must be one of MON, TUE, WED, THU, FRI (got "${item.day}").`
            );
          }
          if (!Number.isInteger(item.slot_id) || !slotIds.has(item.slot_id)) {
            errors.push(
              `${itemPrefix}.slot_id (${item.slot_id}) does not exist in timeslot.json.`
            );
          }
          if (typeof item.room_id !== 'string' || !roomIds.has(item.room_id)) {
            errors.push(
              `${itemPrefix}.room_id ("${item.room_id}") does not exist in rooms.json.`
            );
          }
          for (const field of ['course_code', 'instructor', 'type']) {
            if (typeof item[field] !== 'string' || !item[field].trim()) {
              errors.push(`${itemPrefix}.${field} must be a non-empty string.`);
            }
          }
        });
      });
    });
  }

  return errors;
}

export async function loadAndValidateDir(dataDir) {
  const files = {
    rooms: path.join(dataDir, 'rooms.json'),
    timeslots: path.join(dataDir, 'timeslot.json'),
    masterTimetable: path.join(dataDir, 'master_timetable.json'),
  };

  const parsed = {};
  for (const [key, filePath] of Object.entries(files)) {
    const raw = await fs.readFile(filePath, 'utf8');
    try {
      parsed[key] = JSON.parse(raw);
    } catch (err) {
      throw new Error(
        `Invalid JSON syntax in ${path.basename(filePath)}: ${err.message}`
      );
    }
  }

  const errors = validateDataset(parsed);
  return { parsed, errors };
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const targetDir = path.resolve(process.argv[2] ?? 'data');
  try {
    const { parsed, errors } = await loadAndValidateDir(targetDir);
    if (errors.length > 0) {
      console.error(
        `[validate-data] Found ${errors.length} error(s) in ${targetDir}:`
      );
      for (const err of errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }
    const batchCount = parsed.masterTimetable.reduce(
      (sum, entry) => sum + entry.timetable.length,
      0
    );
    console.log(
      `[validate-data] OK (${parsed.rooms.length} rooms, ${parsed.timeslots.length} timeslots, ${batchCount} batches)`
    );
  } catch (err) {
    console.error(`[validate-data] ${err.message}`);
    process.exit(1);
  }
}
