export interface ParserResult {
  csv: string;
  warnings: string[];
  skippedRows: number;
}

export interface StaticParserModule {
  parserId: string;
  parsingVersion: number;
  supportedExtensions: string[];
  parse: (buffer: ArrayBuffer) => Promise<ParserResult>;
}
