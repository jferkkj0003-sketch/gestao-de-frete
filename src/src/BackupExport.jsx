import React, { useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { loadBackupData } from './lib/cloud';

export default function BackupExport() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function exportBackup() {
    setBusy(true); setMessage('');
    try {
      const data = await loadBackupData();
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Gestão de Frete'; workbook.created = new Date();
      const info = workbook.addWorksheet('Leia primeiro');
      info.addRows([['Exportação dos dados de Gestão de Frete'], ['Gerado em', new Date().toLocaleString('pt-BR', { timeZone: 'America/Manaus' })], ['Contém', 'Motoristas, tickets, fechamentos e prévias disponíveis para esta conta.'], ['Atenção', 'Contém dados pessoais e bancários. Guarde em local protegido.'], ['Limitações', 'Não inclui arquivos de comprovantes, contas, senhas, histórico de auditoria ou configuração do sistema. Não existe importação automática.']]);
      info.getColumn(1).width = 20; info.getColumn(2).width = 90; info.getRow(1).font = { bold: true };
      for (const [key, title] of [['drivers','Motoristas'],['tickets','Tickets'],['closures','Fechamentos'],['freight_previews','Pré-visualizações']]) {
        const sheet = workbook.addWorksheet(title); const rows = data[key];
        const fields = [...new Set(rows.flatMap((row) => Object.keys(row)))];
        if (!fields.length) { sheet.addRow(['Sem registros']); continue; }
        sheet.addRow(fields); sheet.getRow(1).font = { bold: true }; sheet.views = [{ state: 'frozen', ySplit: 1 }];
        for (const row of rows) sheet.addRow(fields.map((field) => { const v = row[field]; return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v; }));
        sheet.columns.forEach((column) => { column.width = 24; });
      }
      const bytes = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const link = document.createElement('a'); link.href = url; link.download = `gestao-frete-backup-${new Date().toISOString().slice(0,10)}.xlsx`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMessage('Planilha gerada. Ela não inclui comprovantes ou contas e não permite restauração automática.');
    } catch (error) { setMessage(`Não foi possível exportar: ${error.message || 'tente novamente'}`); }
    finally { setBusy(false); }
  }
  return <section className="backup-export"><h3>Exportar dados</h3><p>Baixe os registros em Excel. O arquivo contém dados pessoais e bancários; guarde-o em local protegido.</p><button className="button secondary" type="button" disabled={busy} onClick={exportBackup}><ArrowDownToLine size={16} /> {busy ? 'Preparando…' : 'Exportar para Excel'}</button>{message && <p role="status">{message}</p>}</section>;
}
