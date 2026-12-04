import type { CodeMapping, LanguagePlugin, VirtualCode } from "@volar/language-core";
import type { IScriptSnapshot } from "typescript";
import type { URI } from "vscode-uri";
import { buildEmbeddedCodes } from "./embedded-codes";

export const dialtoneLanguagePlugin: LanguagePlugin<URI> = {
  createVirtualCode(scriptId, _languageId, snapshot): DialtoneVirtualCode {
    return new DialtoneVirtualCode(snapshot, scriptId.path);
  },

  updateVirtualCode(_fileId, languageCode: DialtoneVirtualCode, snapshot): VirtualCode {
    languageCode.update(snapshot);
    return languageCode;
  },

  getLanguageId(_scriptId) {
    return 'dialtone';
  },
};

export class DialtoneVirtualCode implements VirtualCode {
  id = "main";
  languageId = "dialtone";
  mappings: CodeMapping[] = [];
  embeddedCodes: VirtualCode[] = [];
  snapshot: IScriptSnapshot;
  fileName: string;

  constructor(snapshot: IScriptSnapshot, fileName: string) {
    this.snapshot = snapshot;
    this.fileName = fileName;
    this.onSnapshotUpdated();
  }

  public update(newSnapshot: IScriptSnapshot) {
    this.snapshot = newSnapshot;
    this.onSnapshotUpdated();
  }

  onSnapshotUpdated() {
    const snapshotContent = this.snapshot.getText(0, this.snapshot.getLength());

    // Create virtual code objects for embedded languages
    this.embeddedCodes = buildEmbeddedCodes(snapshotContent, this.fileName).map(embeddedLanguage => {
      return {
        id: embeddedLanguage.id,
        languageId: embeddedLanguage.languageId,
        mappings: embeddedLanguage.mappings,
        snapshot: {
          getText: (start, end) => embeddedLanguage.content.substring(start, end),
          getLength: () => embeddedLanguage.content.length,
          getChangeRange: () => undefined,
        }
      }
    });

    this.mappings = [{
      sourceOffsets: [0],
      generatedOffsets: [0],
      lengths: [this.snapshot.getLength()],
      data: {
        completion: true,
        semantic: true,
      },
    }];
  }
}
