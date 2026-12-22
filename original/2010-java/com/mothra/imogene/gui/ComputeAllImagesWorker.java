/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.List;
import javax.swing.SwingWorker;

import com.mothra.imogene.ImagePhenotype;

/**
 * @author Harley Davis
 * 
 */
public class ComputeAllImagesWorker extends
		SwingWorker<List<ImagePhenotype>, ImagePhenotype> {

	private ImoApp _app;
	GuiEvolutionController _controller;
	private int _genIndex;

	@SuppressWarnings("unused")
	private ComputeAllImagesWorker() {
	}

	public ComputeAllImagesWorker(ImoApp app, GuiEvolutionController controller,
			int genIndex) {
		_app = app;
		_controller = controller;
		_genIndex = genIndex;
	}

	/**
	 * Need to wait until the controller is initialized... (non-Javadoc)
	 * 
	 * @see javax.swing.SwingWorker#doInBackground()
	 */
	@Override
	protected List<ImagePhenotype> doInBackground() throws Exception {
		int n = _controller.getPopulationSize();
		List<ImagePhenotype> result = new ArrayList<ImagePhenotype>(n);
		for (int i = 0; i < n; i++) {
			BufferedImage img = (BufferedImage) _controller.getPhenotype(
					_genIndex, i);
			ImagePhenotype ip = new ImagePhenotype(img, i);
			publish(ip);
			result.add(ip);
		}
		return result;
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see javax.swing.SwingWorker#done()
	 */
	@Override
	protected void done() {
		_app.getNewMenuItem().setEnabled(true);
		_app.getNextGenMenuItem().setEnabled(true);
		_app.stopWaitPanel();
		System.out.println("ImageWorker.done");
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see javax.swing.SwingWorker#process(java.util.List)
	 */
	@Override
	protected void process(List<ImagePhenotype> ips) {
		for (ImagePhenotype ip : ips) {
			int i = ip.getIndex();
			BufferedImage img = ip.getImage();
			ImageViewer iv = _app.getImageViewer(i);
			iv.setImage(img);
			iv.setToolTipText(_controller.getIndividualToolTip(_genIndex, i));
			System.out.println("ImageWorker.process: " + i);
		}
	}

}
