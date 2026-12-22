<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use RuntimeException;
use SimpleXMLElement;
use ZipArchive;

class BallotFileParser
{
    public function parse(UploadedFile $file): array
    {
        return match (strtolower($file->getClientOriginalExtension())) {
            'csv' => $this->parseCsv($file->getRealPath()),
            'xlsx' => $this->parseXlsx($file->getRealPath()),
            default => throw new RuntimeException('Only CSV and XLSX files are supported.'),
        };
    }

    private function parseCsv(string $path): array
    {
        $handle = fopen($path, 'rb');
        if (! $handle) throw new RuntimeException('The uploaded CSV file could not be read.');
        $rows = [];
        while (($row = fgetcsv($handle)) !== false) $rows[] = $row;
        fclose($handle);
        return $this->normalize($rows);
    }

    private function parseXlsx(string $path): array
    {
        if (! class_exists(ZipArchive::class)) throw new RuntimeException('XLSX support requires the PHP ZIP extension.');
        $zip = new ZipArchive();
        if ($zip->open($path) !== true) throw new RuntimeException('The uploaded XLSX workbook could not be opened.');
        try {
            $shared = [];
            if (($xml = $zip->getFromName('xl/sharedStrings.xml')) !== false) {
                $document = $this->xml($xml);
                foreach ($document->si as $item) {
                    $text = (string) $item->t;
                    if ($text === '') foreach ($item->r as $run) $text .= (string) $run->t;
                    $shared[] = $text;
                }
            }
            $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
            if ($sheetXml === false) throw new RuntimeException('The XLSX workbook does not contain a readable first worksheet.');
            $sheet = $this->xml($sheetXml); $rows = [];
            foreach ($sheet->sheetData->row as $row) {
                $values = [];
                foreach ($row->c as $cell) {
                    $reference = (string) $cell['r'];
                    preg_match('/([A-Z]+)\d+/', $reference, $matches);
                    $index = $this->columnIndex($matches[1] ?? 'A');
                    $type = (string) $cell['t'];
                    $value = $type === 'inlineStr' ? (string) $cell->is->t : (string) $cell->v;
                    if ($type === 's') $value = $shared[(int) $value] ?? '';
                    $values[$index] = $value;
                }
                if ($values) { ksort($values); $rows[] = array_replace(array_fill(0, max(array_keys($values)) + 1, ''), $values); }
            }
            return $this->normalize($rows);
        } finally { $zip->close(); }
    }

    private function normalize(array $rows): array
    {
        if (! $rows) throw new RuntimeException('The uploaded file is empty.');
        $headers = array_map(fn ($value) => strtolower(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $value))), array_shift($rows));
        $referenceIndex = array_search('application reference', $headers, true);
        $resultIndex = array_search('ballot result', $headers, true);
        if ($referenceIndex === false || $resultIndex === false) throw new RuntimeException('Required columns are missing. Use "Application Reference" and "Ballot Result".');
        $normalized = [];
        foreach ($rows as $offset => $row) {
            if (count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) continue;
            $normalized[] = ['row_number' => $offset + 2, 'application_reference' => trim((string) ($row[$referenceIndex] ?? '')), 'ballot_result' => trim((string) ($row[$resultIndex] ?? ''))];
        }
        return $normalized;
    }

    private function xml(string $xml): SimpleXMLElement
    {
        $result = simplexml_load_string($xml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA);
        if (! $result) throw new RuntimeException('The XLSX workbook contains invalid XML.');
        return $result;
    }

    private function columnIndex(string $letters): int
    {
        $index = 0;
        foreach (str_split($letters) as $letter) $index = $index * 26 + ord($letter) - 64;
        return $index - 1;
    }
}
