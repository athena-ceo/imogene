/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.Dialog;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import javax.swing.*;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 *
 */
public class ShowImageDialog extends JDialog {
	
	/**
	 * 
	 */
	private static final long serialVersionUID = -3005670018574091329L;
	
	private JSpinner _widthSpinner;
	private JSpinner _heightSpinner;
	private JButton _okButton;
	private JButton _cancelButton;
	private boolean _canceled = false;

	public ShowImageDialog(ImoApp app) {
		super(app.getJFrame());
	}
	
	public void doShowImageDialog() {
		JPanel panel = new JPanel();
		panel.setLayout(new SpringLayout());
		setTitle("Choose Image Size");
		setContentPane(panel);
		_widthSpinner = addSpinner("Width:", panel);
		_heightSpinner = addSpinner("Height:", panel);
		_okButton = addButton("OK", panel, false);
		_cancelButton = addButton("Cancel", panel, true);
		Util.makeCompactGrid(panel,
                3, 2, 	//rows, cols
                10, 10, //initX, initY
                6, 10); //xPad, yPad
		pack();
		setModalityType(Dialog.ModalityType.DOCUMENT_MODAL);
		setVisible(true);
	}
	
	private JSpinner addSpinner(String name, JPanel panel) {
		JLabel wl = new JLabel(name);
		JSpinner ws = new JSpinner(new SpinnerNumberModel(1000, 0, 3000, 1));
		wl.setLabelFor(ws);
		panel.add(wl);
		panel.add(ws);
		return ws;
	}
	
	private JButton addButton(String label, JPanel panel, boolean ok) {
		JButton b = new JButton();
		b.setText(label);
		b.addActionListener(new ButtonActionListener(this, ok));
		panel.add(b);
		return b;
	}
	
	private class ButtonActionListener implements ActionListener {
		
		private ShowImageDialog _dialog;
		final private boolean _canceled;
		
		public ButtonActionListener(ShowImageDialog dialog, boolean canceled) {
			super();
			_dialog = dialog;
			_canceled = canceled;
		}

		/* (non-Javadoc)
		 * @see java.awt.event.ActionListener#actionPerformed(java.awt.event.ActionEvent)
		 */
		@Override
		public void actionPerformed(ActionEvent e) {
			_dialog.setCanceled(_canceled);
			_dialog.setVisible(false);
		}
		
	}
	
	/**
	 * @param canceled the canceled to set
	 */
	public void setCanceled(boolean canceled) {
		_canceled = canceled;
	}

	/**
	 * @return the canceled
	 */
	public boolean isCanceled() {
		return _canceled;
	}
	
	public int getHeight() {
		return getSpinnerValue(_heightSpinner);
	}
	
	public int getWidth() {
		return getSpinnerValue(_widthSpinner);
	}
	
	private int getSpinnerValue(JSpinner spinner) {
		SpinnerNumberModel model = (SpinnerNumberModel)spinner.getModel();
		return model.getNumber().intValue();
	}
	

}
