/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.Dimension;

import javax.swing.*;

/**
 * @author Harley Davis
 *
 */
public class ImagePanel extends JPanel {
	
	private ImoApp _app;
	
	@SuppressWarnings("unused")
	private ImagePanel() {
		super();
	}
	
	public ImagePanel(ImoApp app) {
		_app = app;
	}

	/**
	 * 
	 */
	private static final long serialVersionUID = 2092685578538204328L;

	/* (non-Javadoc)
	 * @see java.awt.Component#setSize(java.awt.Dimension)
	 */
	@Override
	public void setSize(Dimension d) {
		super.setSize(d);
		setSizeInternal(d.width, d.height);
	}

	/* (non-Javadoc)
	 * @see java.awt.Component#setSize(int, int)
	 */
	@Override
	public void setSize(int width, int height) {
		super.setSize(width, height);
		setSizeInternal(width, height);
	}
	
	public void setSizeInternal(int width, int height) {
		System.out.println("RESIZED");
		ComputeAllImagesWorker worker = new ComputeAllImagesWorker(_app, _app.getController(), _app.getGenIndex());
		worker.execute();
	}

}
