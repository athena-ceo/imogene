/**
 * 
 */
package com.mothra.imogene.gui;

import javax.swing.SwingWorker;

import com.mothra.imogene.Evolution;

/**
 * @author Harley Davis
 *
 */
public class StartEvolutionWorker extends SwingWorker<Evolution, Void> {

	private GuiEvolutionController _controller;
	private ImoApp _app;
	
	@SuppressWarnings("unused")
	private StartEvolutionWorker() {}
	
	public StartEvolutionWorker(ImoApp app, GuiEvolutionController controller) {
		_app = app;
		_controller = controller;
	}
	
	/* (non-Javadoc)
	 * @see javax.swing.SwingWorker#doInBackground()
	 */
	@Override
	protected Evolution doInBackground() throws Exception {
		Evolution result = _controller.newEvolution();
		result.nextGeneration();
		return result;
	}
	
	@Override
	public void done() {
		_app.updateImageViewers();
		_app.setStatus("Done initializing evolution.");
	}

}
