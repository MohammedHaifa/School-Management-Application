"use client"

import { forwardRef } from "react"
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import DatePicker from "react-datepicker"
import "react-datepicker/dist/react-datepicker.css"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const DatePickerButton = forwardRef<
  HTMLButtonElement,
  {
    value?: string
    onClick?: () => void
    placeholder?: string
    disabled?: boolean
    className?: string
  }
>(function DatePickerButton({ value, onClick, placeholder, disabled, className }, ref) {
  return (
    <Button
      type="button"
      ref={ref}
      variant="outline"
      disabled={disabled}
      onClick={onClick}
      className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground", className)}
    >
      <CalendarIcon className="mr-2 h-4 w-4" />
      {value ? value : <span>{placeholder}</span>}
    </Button>
  )
})

interface DatePickerProps {
  value?: Date
  onChange: (date: Date | null) => void
  placeholder?: string
  disabled?: boolean
  minDate?: Date
  maxDate?: Date
  /** Calendar month/year to open on when there is no selected value. */
  openToDate?: Date
  showYearDropdown?: boolean
  showMonthDropdown?: boolean
  className?: string
  buttonClassName?: string
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function yearOptions(minDate?: Date, maxDate?: Date) {
  const maxYear = (maxDate || new Date()).getFullYear()
  const minYear = minDate?.getFullYear() ?? maxYear - 30
  const years: number[] = []
  for (let year = maxYear; year >= minYear; year -= 1) years.push(year)
  return years
}

function PickerHeader({
  date,
  years,
  changeYear,
  changeMonth,
  decreaseMonth,
  increaseMonth,
  prevMonthButtonDisabled,
  nextMonthButtonDisabled,
}: {
  date: Date
  years: number[]
  changeYear: (year: number) => void
  changeMonth: (month: number) => void
  decreaseMonth: () => void
  increaseMonth: () => void
  prevMonthButtonDisabled: boolean
  nextMonthButtonDisabled: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-1 px-2 pb-1">
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-muted disabled:opacity-40"
        onClick={decreaseMonth}
        disabled={prevMonthButtonDisabled}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="flex min-w-0 items-center gap-1">
        <select
          className="h-8 max-w-[8.5rem] rounded-md border border-input bg-background px-1.5 text-sm"
          value={date.getMonth()}
          onChange={(event) => changeMonth(Number(event.target.value))}
        >
          {MONTHS.map((month, index) => (
            <option key={month} value={index}>
              {month}
            </option>
          ))}
        </select>
        <select
          className="h-8 w-[4.75rem] rounded-md border border-input bg-background px-1.5 text-sm"
          value={date.getFullYear()}
          onChange={(event) => changeYear(Number(event.target.value))}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-muted disabled:opacity-40"
        onClick={increaseMonth}
        disabled={nextMonthButtonDisabled}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

export function DatePickerInput({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled = false,
  minDate,
  maxDate,
  openToDate: openToDateProp,
  className,
  buttonClassName,
}: DatePickerProps) {
  const openToDate = value || openToDateProp || maxDate || minDate || new Date()
  const years = yearOptions(minDate, maxDate)

  return (
    <div className={cn("relative", className)}>
      <DatePicker
        selected={value}
        onChange={(date) => {
          if (date) onChange(date)
        }}
        disabled={disabled}
        minDate={minDate}
        maxDate={maxDate}
        openToDate={openToDate}
        dateFormat="dd MMM yyyy"
        placeholderText={placeholder}
        shouldCloseOnSelect
        showDisabledMonthNavigation
        customInput={
          <DatePickerButton placeholder={placeholder} disabled={disabled} className={buttonClassName} />
        }
        wrapperClassName="w-full"
        calendarClassName="edzul-datepicker"
        popperClassName="edzul-datepicker-popper z-[80]"
        popperPlacement="bottom-start"
        popperProps={{ strategy: "fixed" }}
        renderCustomHeader={(props) => <PickerHeader {...props} years={years} />}
      />
    </div>
  )
}

interface DateRangePickerProps {
  startDate?: Date | null
  endDate?: Date | null
  onChange: (range: [Date | null, Date | null]) => void
  placeholder?: string
  disabled?: boolean
  minDate?: Date
  maxDate?: Date
  className?: string
  buttonClassName?: string
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
  placeholder = "From – to",
  disabled = false,
  minDate,
  maxDate,
  className,
  buttonClassName,
}: DateRangePickerProps) {
  const years = yearOptions(minDate, maxDate)
  const openToDate = startDate || endDate || maxDate || minDate || new Date()

  return (
    <div className={cn("relative", className)}>
      <DatePicker
        selectsRange
        startDate={startDate || undefined}
        endDate={endDate || undefined}
        onChange={(dates) => {
          const [start, end] = (Array.isArray(dates) ? dates : [dates, null]) as [Date | null, Date | null]
          onChange([start ?? null, end ?? null])
        }}
        disabled={disabled}
        minDate={minDate}
        maxDate={maxDate}
        openToDate={openToDate}
        dateFormat="dd MMM yyyy"
        placeholderText={placeholder}
        shouldCloseOnSelect
        showDisabledMonthNavigation
        customInput={
          <DatePickerButton placeholder={placeholder} disabled={disabled} className={buttonClassName} />
        }
        wrapperClassName="w-full"
        calendarClassName="edzul-datepicker"
        popperClassName="edzul-datepicker-popper z-[80]"
        popperPlacement="bottom-start"
        popperProps={{ strategy: "fixed" }}
        renderCustomHeader={(props) => <PickerHeader {...props} years={years} />}
      />
    </div>
  )
}
