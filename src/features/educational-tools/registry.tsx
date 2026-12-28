import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export const toolComponents: Record<string, LazyExoticComponent<ComponentType>> = {
  'linux-lab': lazy(() => import('@/features/linux-lab/LinuxLab')),
  'number-converter': lazy(() => import('./tools/NumberConverter')),
  'subnet-calculator': lazy(() => import('./tools/SubnetCalculator')),
  'logic-gates': lazy(() => import('./tools/LogicGates')),
  'storage-converter': lazy(() => import('./tools/StorageConverter')),
  'html-playground': lazy(() => import('./tools/HtmlPlayground')),
}
