/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.event.MouseEvent;
import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.HashMap;

import javax.swing.JPopupMenu;
import javax.swing.event.*;

/**
 * @author Harley Davis
 * 
 */
public class ImageViewerMouseListener extends MouseInputAdapter {

	ImoApp _app;
	ImageViewer _viewer;
	int _genIndex;
	int _indIndex;

	private static final int DEFAULT_WIDTH = 1000;
	private static final int DEFAULT_HEIGHT = 1000;
	private static final String DEFAULT_SDESC = "" + DEFAULT_WIDTH + "x" + DEFAULT_HEIGHT;
	private static final String DEFAULT_DESC = "Show image at " + DEFAULT_SDESC;

	public ImageViewerMouseListener(ImoApp app, ImageViewer viewer) {
		_app = app;
		_viewer = viewer;
		_genIndex = viewer.getGenIndex();
		_indIndex = viewer.getIndex();
	}

	public void mouseClicked(MouseEvent e) {
		int button = e.getButton();
		if (button == MouseEvent.BUTTON1) {
			leftClick(e);
		} else if (e.isPopupTrigger()) {
			// FIXME This doesn't work on Windows Vista??
			System.out.println("Popup trigger!!");
			rightClick(e);
		} else if (e.getButton() == MouseEvent.BUTTON3) {
			//System.out.println("Button3");
			rightClick(e);
		} else {
			_app.setStatus("Clicked: " + e);
		}
	}

	public void mouseReleased(MouseEvent e) {
		if (e.isPopupTrigger()) {
			// FIXME DOesn't work on Vista??
			rightClick(e);
		} else {
			_app.setStatus("Released: " + e);
		}
	}

	public void leftClick(MouseEvent e) {
		GuiEvolutionController controller = _app.getController();
		int index = _viewer.getIndex();
		int genIndex = _app.getGenIndex();
		controller.adjustFitness(_app.getGenIndex(), index, e.getClickCount());
		_app.setStatus("Increased fitness to " + controller.getFitness(genIndex, index));
	}

	public void rightClick(MouseEvent e) {
		JPopupMenu menu = new JPopupMenu();
		GuiEvolutionController cont = _app.getController();
		int index = _viewer.getIndex();
		int genIndex = _app.getGenIndex();
		HashMap<String, BufferedImage> images = cont.getImages(genIndex, index);
		for (String path : images.keySet()) {
			BufferedImage image = images.get(path);
			int width = image.getWidth();
			int height = image.getHeight();
			String desc = "Show image at " + width + "x" + height + " (from " + path + ")";
			String sdesc = "" + width + "x" + height;
			ShowImagePanelAction action = new ShowImagePanelAction(desc, sdesc, 0, _app, genIndex,
					index, width, height);
			menu.add(action);
		}
		menu.add(new ShowImagePanelAction(DEFAULT_DESC, DEFAULT_SDESC, 0, _app, genIndex, index,
				DEFAULT_WIDTH, DEFAULT_HEIGHT));
		menu.add(new ShowImagePanelAction("Show image at dimensions...", "Enter width / height", 0, 
				_app, genIndex, index, -1, -1));
		menu.addSeparator();
		menu.add(new SaveImageAction("Save Image...", "save", 0, _app, _viewer.getImage()));
		menu.show(_viewer, e.getX(), e.getY());
	}

}
