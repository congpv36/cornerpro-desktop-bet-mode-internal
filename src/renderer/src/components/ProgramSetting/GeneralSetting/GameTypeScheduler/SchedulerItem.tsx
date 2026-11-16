import React, { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Checkbox } from '@renderer/components/ui/checkbox'
import { Input } from '@renderer/components/ui/input'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@renderer/components/ui/tooltip'
import QuestionMarkCircle from '@renderer/icons/question-mark-circle'

interface SchedulerItemProps {
  label: string
  state: {
    value: number
    input: string
    setValue: (val: number) => void
    setInput: (val: string) => void
  }
  id: string
}

export const SchedulerItem: React.FC<SchedulerItemProps> = ({ label, state, id }) => {
  const { t } = useTranslation('layout')
  const [error, setError] = useState<string | null>(null)

  const handleCheckboxChange = useCallback(() => {
    state.setValue(Number(!state.value))
    setError(null)
  }, [state])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value.replace(/[^0-9\-,]/g, '')
      const entries = value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const entryFormat = /^\d{4}-\d{4}$/
      if (entries.length > 2) {
        setError(t('only_2_time_ranges'))
        return
      }
      if (entries.some((entry) => entry && !entryFormat.test(entry))) {
        setError(t('format_hhmm'))
      } else {
        setError(null)
      }
      state.setInput(value)
    },
    [state, t]
  )
  return (
    <>
      <div className="flex items-center">
        <div className="w-1/3 flex items-center gap-2">
          <Checkbox id={id} onCheckedChange={handleCheckboxChange} checked={Boolean(state.value)} />

          <label htmlFor={id} className="cursor-pointer">
            {label}
          </label>
        </div>
        <div className="w-full justify-end flex items-center">
          <div className="relative">
            <Input
              type="text"
              id={`${id}_Text`}
              className={`pr-10 w-full border-border-default  bg-white ${!state.value ? 'text-gray-500' : ''}`}
              disabled={!state.value}
              maxLength={19}
              value={state.input}
              onChange={handleInputChange}
              placeholder={t('scheduler_example')}
            />
            <div className="absolute right-2 top-1 cursor-pointer">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger className="cursor-pointer">
                    <QuestionMarkCircle className="text-[#85888E]" />
                  </TooltipTrigger>
                  <TooltipContent
                    side="left"
                    className="bg-gray-50 text-gray-800 border border-border-default  shadow-lg "
                  >
                    <p>{t('scheduler_example')}</p>
                    <p>{t('scheduler_on_during')}</p>
                    <p>{t('scheduler_example_time_1')}</p>
                    <p>{t('scheduler_example_time_2')}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>
      </div>
      {error && <span className="text-red-500 text-xs mt-1">{error}</span>}
    </>
  )
}
