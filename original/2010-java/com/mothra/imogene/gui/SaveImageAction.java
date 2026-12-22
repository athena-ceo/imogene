/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.event.ActionEvent;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;

import javax.imageio.ImageIO;
import javax.swing.*;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 *
 */
public class SaveImageAction extends AbstractAction {
	
	/**
	 * 
	 */
	private static final long serialVersionUID = -4824456643816573591L;
	private ImoApp _app;
	private BufferedImage _image;
	
	public SaveImageAction(String des, String shortDes, int mnemonic, ImoApp app, BufferedImage image) {
		super(des, null);
		_app = app;
		_image = image;
		putValue(SHORT_DESCRIPTION, shortDes);
		putValue(MNEMONIC_KEY, mnemonic);
	}

	/* (non-Javadoc)
	 * @see java.awt.event.ActionListener#actionPerformed(java.awt.event.ActionEvent)
	 */
	@Override
	public void actionPerformed(ActionEvent arg0) {
		JFileChooser fc = new JFileChooser();
		fc.setFileFilter(new ImageFilter());
		int val = fc.showSaveDialog(_app.getJFrame());
        if (val == JFileChooser.APPROVE_OPTION) {
            File file = fc.getSelectedFile();
            try {
				ImageIO.write(_image, Util.getExtension(file), file);
			} catch (IOException e) {
				System.err.println("Can't save file: " + file + ": " + e);
			}
        }
	}

}
