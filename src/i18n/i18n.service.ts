import { Injectable } from '@nestjs/common'
import { en } from './en'
import { ru } from './ru'

export type Lang = 'en' | 'ru'
export type Translations = typeof en

const TRANSLATIONS: Record<Lang, Translations> = { en, ru }

@Injectable()
export class I18nService {
  /** Получить объект переводов для языка */
  t(lang: Lang): Translations {
    return TRANSLATIONS[lang] ?? TRANSLATIONS.en
  }
}
