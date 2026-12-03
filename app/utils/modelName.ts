import { AI_RULES } from '~/services/types'

/** A model name the service accepts; null is the default. */
export const modelNameOk = (model: string | null) => model === null || (model.length <= AI_RULES.modelMax && AI_RULES.modelName.test(model))
