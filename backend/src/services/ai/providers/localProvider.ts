import type { AssignmentRecord } from '../../../modules/assignments/assignments.repository';
import type {
  AIEvaluationProvider,
  FactCheckResult,
  RubricCriterionInput,
  RubricEvaluationResult,
  TranscriptionResult,
  VisualAnalysisResult,
} from '../types';

export class LocalProvider implements AIEvaluationProvider {
  readonly providerName = 'local-placeholder';

  async transcribe(_videoPath: string): Promise<TranscriptionResult> {
    throw new Error('LocalProvider.transcribe is not implemented; set AI_PROVIDER=gemini');
  }

  async analyzeFrames(
    _videoPath: string,
    _assignmentDescription: string,
  ): Promise<VisualAnalysisResult> {
    throw new Error('LocalProvider.analyzeFrames is not implemented');
  }

  async evaluateRubric(
    _transcript: string,
    _assignment: AssignmentRecord,
    _criteria: RubricCriterionInput[],
  ): Promise<RubricEvaluationResult> {
    throw new Error('LocalProvider.evaluateRubric is not implemented');
  }

  async factCheck(
    _transcript: string,
    _assignmentDescription: string,
  ): Promise<FactCheckResult> {
    throw new Error('LocalProvider.factCheck is not implemented');
  }
}
