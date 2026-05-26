'use client';

import { useEffect, useMemo, useState } from 'react';
import { format, parse } from 'date-fns';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function toDateTimeLocalValue(date: Date) {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function DateTimePicker({
  id,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const parsed = useMemo(() => {
    if (!value) {
      return new Date();
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date() : date;
  }, [value]);

  const [open, setOpen] = useState(false);
  const [datePart, setDatePart] = useState(format(parsed, 'yyyy-MM-dd'));
  const [hour, setHour] = useState(pad(parsed.getHours()));
  const [minute, setMinute] = useState(pad(parsed.getMinutes()));

  useEffect(() => {
    setDatePart(format(parsed, 'yyyy-MM-dd'));
    setHour(pad(parsed.getHours()));
    setMinute(pad(parsed.getMinutes()));
  }, [parsed]);

  const displayValue = value
    ? format(parse(toDateTimeLocalValue(parsed), "yyyy-MM-dd'T'HH:mm", new Date()), 'MMM d, yyyy · HH:mm')
    : 'Select date and time';

  const apply = () => {
    const combined = parse(`${datePart}T${hour}:${minute}`, "yyyy-MM-dd'T'HH:mm", new Date());
    onChange(toDateTimeLocalValue(combined));
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        className="flex h-10 w-full items-center rounded-md border border-slate-200 bg-white px-3 text-left text-sm text-surface-ink shadow-xs disabled:cursor-not-allowed disabled:opacity-60"
        onClick={() => setOpen((current) => !current)}
      >
        {displayValue}
      </button>

      {open && !disabled ? (
        <div className="absolute z-40 mt-2 w-full min-w-[280px] rounded-md border border-slate-200 bg-white p-4 shadow-lg">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${id}-date`}>Date</Label>
              <Input
                id={`${id}-date`}
                type="date"
                value={datePart}
                onChange={(event) => setDatePart(event.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor={`${id}-hour`}>Hour</Label>
                <Select id={`${id}-hour`} value={hour} onChange={(event) => setHour(event.target.value)}>
                  {Array.from({ length: 24 }).map((_, index) => (
                    <option key={index} value={pad(index)}>
                      {pad(index)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${id}-minute`}>Minute</Label>
                <Select id={`${id}-minute`} value={minute} onChange={(event) => setMinute(event.target.value)}>
                  {Array.from({ length: 60 }).map((_, index) => (
                    <option key={index} value={pad(index)}>
                      {pad(index)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={apply}>
                OK
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
