import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '../ui/kit';
import Panel from '../ui/Panel';
import { formatDate, money } from '../utils/format';
import { printThermalTicket } from '../utils/printThermalTicket';
import { isFreeSale, saleCode, saleDate, saleProducts } from '../utils/ventas';
import './Tickets.css';

function TicketPanel({ title, ticketId, onClose, children }) {
  const [printing, setPrinting] = useState(false);
  const print = async () => {
    setPrinting(true);
    await printThermalTicket(ticketId);
    setPrinting(false);
  };
  return (
    <Panel
      overlay
      title={title}
      subtitle="Papel de 58 mm"
      onClose={onClose}
      footer={
        <>
          <Button tone="outline" onClick={onClose}>Cerrar</Button>
          <Button icon={Printer} onClick={print} busy={printing} busyText="Imprimiendo…">Imprimir</Button>
        </>
      }
    >
      {/* printThermalTicket lee estas clases para armar el texto que va a la impresora. */}
      <div className="ticket-stage"><div className="ticket-paper" id={ticketId}>{children}</div></div>
    </Panel>
  );
}

export function SaleTicket({ sale, onClose }) {
  const free = isFreeSale(sale);
  return (
    <TicketPanel title="Ticket de la venta" ticketId="ticket-impresion" onClose={onClose}>
      <div className="ticket-header">
        <h4>MOLI CELL</h4>
        <div className="ticket-subtitle">Comprobante de Venta</div>
      </div>
      <div className="ticket-divider" />
      <div className="ticket-meta">
        <div className="meta-row"><span>Ticket n°:</span><strong>{saleCode(sale)}</strong></div>
        <div className="meta-row"><span>Fecha:</span><span>{formatDate(saleDate(sale))}</span></div>
        <div className="meta-row"><span>Medio de pago:</span><strong>{sale.metodo_pago || 'Efectivo'}</strong></div>
      </div>
      <div className="ticket-divider" />
      {free ? (
        <div className="ticket-meta"><div className="meta-row"><span>Venta</span><strong>{money(sale.monto)}</strong></div></div>
      ) : (
        <table className="ticket-table">
          <thead><tr><th style={{ width: '15%' }}>Cant</th><th>Producto</th><th>Subtotal</th></tr></thead>
          <tbody>
            {saleProducts(sale).map((item, index) => (
              <tr key={index}>
                <td>{item.cantidad}x</td>
                <td>{item.name || `Producto #${item.producto_id}`}</td>
                <td>{money(Number(item.precio || 0) * Number(item.cantidad || 1))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="ticket-divider" />
      {Number(sale.descuento_monto) > 0 && (
        <div className="ticket-meta">
          <div className="meta-row"><span>Subtotal:</span><strong>{money(sale.subtotal)}</strong></div>
          <div className="meta-row"><span>Descuento efectivo ({Number(sale.descuento_porcentaje)}%):</span><strong>− {money(sale.descuento_monto)}</strong></div>
        </div>
      )}
      <div className="ticket-total-box"><span>TOTAL:</span><strong>{money(sale.monto)}</strong></div>
      <div className="ticket-footer"><p>¡MUCHAS GRACIAS POR SU COMPRA!</p></div>
    </TicketPanel>
  );
}

/** repair: { codigo, fecha, cliente, telefono, equipo, falla, presupuesto } */
export function RepairTicket({ repair, onClose }) {
  return (
    <TicketPanel title="Ticket de la orden" ticketId="ticket-reparacion-impresion" onClose={onClose}>
      <div className="ticket-repair-header">
        <h4>MOLI CELL</h4>
        <div className="ticket-repair-subtitle">Servicio Técnico Especializado</div>
      </div>
      <div className="ticket-repair-divider" />
      <div className="ticket-repair-meta">
        <div className="meta-row"><span>Orden n°:</span><strong>{repair.codigo}</strong></div>
        <div className="meta-row"><span>Fecha:</span><span>{repair.fecha}</span></div>
        {repair.cliente && <div className="meta-row"><span>Cliente:</span><strong>{repair.cliente}</strong></div>}
        {repair.telefono && <div className="meta-row"><span>Teléfono:</span><span>{repair.telefono}</span></div>}
      </div>
      <div className="ticket-repair-divider" />
      <div className="ticket-repair-box"><div className="box-title">Equipo / Dispositivo:</div><div className="box-value">{repair.equipo || '—'}</div></div>
      <div className="ticket-repair-box"><div className="box-title">Servicio / Falla:</div><div className="box-value">{repair.falla || 'Revisión técnica'}</div></div>
      <div className="ticket-repair-divider" />
      <div className="ticket-repair-meta"><div className="meta-row"><span>Total estimado:</span><strong>{repair.presupuesto}</strong></div></div>
      <div className="ticket-repair-divider" />
      <div className="ticket-repair-footer"><p>¡Gracias por confiar en Moli Cell!</p></div>
    </TicketPanel>
  );
}
