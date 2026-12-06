extends RefCounted
class_name AdaptiveStepSystem

## Daily, gradual difficulty calibration. Call recalculate_for_day once per
## local calendar day. Do not call it from the step-sync callback.

const HISTORY_DAYS := 7
const DEFAULT_DAILY_TARGET := 10000.0
const MIN_DAILY_TARGET := 2000.0
const MAX_DAILY_TARGET := 30000.0
const MAX_DAILY_CHANGE_RATIO := 0.10
const MIN_QUEST_STEPS := 100
const MAX_QUEST_STEPS := 50000


static func rolling_daily_average(daily_steps: Dictionary, today: String) -> float:
	var total := 0.0
	var count := 0
	var parts := today.split("-")
	if parts.size() != 3:
		return DEFAULT_DAILY_TARGET
	var cursor := {
		"year": int(parts[0]),
		"month": int(parts[1]),
		"day": int(parts[2])
	}
	for offset in range(HISTORY_DAYS):
		var date_key := _date_key_for_offset(cursor, offset)
		if daily_steps.has(date_key):
			total += float(daily_steps[date_key])
			count += 1
	if count == 0:
		return DEFAULT_DAILY_TARGET
	return total / float(count)


static func recalculate_for_day(
		current_day: String,
		last_recalculation_day: String,
		daily_steps: Dictionary,
		current_daily_target: float
	) -> Dictionary:
	if current_day == last_recalculation_day:
		return {
			"recalculated": false,
			"daily_target": current_daily_target,
			"reason": "already_recalculated_today"
		}

	var average := rolling_daily_average(daily_steps, current_day)
	var desired := clampf(average, MIN_DAILY_TARGET, MAX_DAILY_TARGET)
	var lower_bound := current_daily_target * (1.0 - MAX_DAILY_CHANGE_RATIO)
	var upper_bound := current_daily_target * (1.0 + MAX_DAILY_CHANGE_RATIO)
	var adjusted := clampf(desired, lower_bound, upper_bound)
	adjusted = clampf(adjusted, MIN_DAILY_TARGET, MAX_DAILY_TARGET)

	return {
		"recalculated": true,
		"daily_target": adjusted,
		"rolling_average": average,
		"reason": "daily_calibration"
	}


static func scale_future_quest_steps(base_steps: int, personal_daily_target: float) -> int:
	var ratio := personal_daily_target / DEFAULT_DAILY_TARGET
	return clampi(roundi(float(base_steps) * ratio), MIN_QUEST_STEPS, MAX_QUEST_STEPS)


static func _date_key_for_offset(today: Dictionary, offset: int) -> String:
	var unix_time := Time.get_unix_time_from_datetime_dict(today) - (offset * 86400)
	var date := Time.get_date_dict_from_unix_time(unix_time)
	return "%04d-%02d-%02d" % [date.year, date.month, date.day]
