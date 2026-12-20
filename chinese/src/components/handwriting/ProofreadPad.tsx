import type { ProofreadQuestion } from '../../types/review'
import { original, proofHeight, red, sheetWidth } from '../../utils/ink'
import { SceneIllustration } from '../illustrations/IllustrationView'
import { InkPad, Tools, usePen } from './InkPad'
import { bindSlot, LinesPad, type WritingProps } from './TianziWordPad'

export function ProofreadPad({ question: q, ...props }: WritingProps & { question: ProofreadQuestion }) {
  const brush = usePen(red, true)
  const binding = bindSlot(props, q.id)
  return <div className="stack proof">
    <details><summary>《三年级修改病句符号示例》</summary>
      <SceneIllustration id="proofread-guide"/>
    </details>
    <h3>用修改符号直接在原句上圈画。</h3>
    <Tools brush={brush} {...binding}/>
    <InkPad {...binding} label="原句修改区" width={sheetWidth} height={proofHeight(q.originalSentence)}
      paintBase={ctx => original(ctx, q.originalSentence)} pen={brush.pen} penOnly={props.penOnly}/>
    <h3>写出修改后的完整句子 <small>（选做）</small></h3>
    <LinesPad {...props} id={q.id + '-rewrite'}/>
  </div>
}
