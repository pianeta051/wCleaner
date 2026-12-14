import dayjs from "dayjs";

export const calculateDueDate = (
  baseDate: dayjs.ConfigType,
  frequencyValue: number | undefined,
  frequencyUnit: string | undefined
): number | undefined => {
  if (!baseDate || !frequencyValue || !frequencyUnit) {
    return;
  }

  const base = dayjs(baseDate);

  if (frequencyUnit === "weeks") {
    return base.add(frequencyValue, "week").valueOf();
  }

  if (frequencyUnit === "months") {
    return base.add(frequencyValue, "month").valueOf();
  }

  return;
};
