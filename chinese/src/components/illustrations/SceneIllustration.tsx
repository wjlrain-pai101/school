import { renderToStaticMarkup } from 'react-dom/server'
import type { IllustrationId } from '../../types/review'
import { Drawing } from './IllustrationView'

export { SceneIllustration, SCENES } from './IllustrationView'

// 仅导出试卷时需要 React 的服务端渲染器。普通页面直接从 IllustrationView 导入组件。
export function renderIllustrationSvgString(id: IllustrationId): string {
  return renderToStaticMarkup(<Drawing id={id}/>)
}
