/** 独立版不再内置 426 个实验；客户端场景表为空。 */
import type { ComponentType } from 'react'
import type { SceneProps } from '../../../model/lecture/physics/types.js'

export const scenes: Record<string, ComponentType<SceneProps>> = {}
