/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.Dimension;
import java.awt.event.ActionEvent;
import java.awt.image.BufferedImage;

import javax.swing.*;
import javax.swing.tree.*;

import com.mothra.imogene.geneclass.Gene;


/**
 * @author Harley Davis
 * 
 */
public class ShowImagePanelAction extends AbstractAction {
	
	/**
	 * 
	 */
	private static final long serialVersionUID = 2638501444389455864L;
	
	private ImoApp _app;
	private int _genIndex;
	private int _indIndex;
	private int _width;
	private int _height;
	
	public ShowImagePanelAction(String des, String shortDes, int mnemonic, ImoApp app,
			int genIndex, int indIndex, int width, int height) {
		super(des, null);
		putValue(SHORT_DESCRIPTION, shortDes);
		putValue(MNEMONIC_KEY, mnemonic);
		_app = app;
		_genIndex = genIndex;
		_indIndex = indIndex;
		_width = width;
		_height = height;
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * java.awt.event.ActionListener#actionPerformed(java.awt.event.ActionEvent)
	 */
	@Override
	public void actionPerformed(ActionEvent e) {
		if (_width < 0 || _height < 0) {
			ShowImageDialog dialog = new ShowImageDialog(_app);
			dialog.doShowImageDialog();
			if (dialog.isCanceled()) {
				dialog.dispose();
				System.out.println("Canceled the dialog...");
				return;
			} else {
				_width = dialog.getWidth();
				_height = dialog.getHeight();
				dialog.dispose();
				System.out.println("Found dimensions: " + _width + ", " + _height);
			}
		}
		GuiEvolutionController controller = _app.getController();
		JFrame frame = new JFrame("Generation: " + _genIndex + " Individual: " + _indIndex);
		frame.setPreferredSize(new Dimension(_width, _height));
		BufferedImage image = (BufferedImage)controller.getPhenotype(_genIndex, _indIndex, _width, _height);
		ImageViewer iv = new ImageViewer(_app, image, _genIndex, _indIndex);
		iv.setPreferredSize(new Dimension(_width, _height));
		iv.addMouseListener(new ImageViewerMouseListener(_app, iv));
		JScrollPane pane = new JScrollPane(iv);
		JTabbedPane tpane = new JTabbedPane();
		tpane.addTab("Image (" + _width + "x" + _height + ")", pane);
		
		DefaultMutableTreeNode root = fillTree(controller.getIndividual(_genIndex, _indIndex).getGenome().getRoot());
		JTree tree = new JTree(root);
		tree.setShowsRootHandles(true);
		tree.setSelectionRow(tree.getRowCount()-1);
		JScrollPane treePane = new JScrollPane(tree);		
		tpane.addTab("Genotype", treePane);
		
		frame.setContentPane(tpane);
		pane.setOpaque(true);
		frame.pack();
		frame.setVisible(true);
	}


	/**
	 * @param tree
	 */
	private DefaultMutableTreeNode fillTree(Gene gene) {
		String label = gene.getName() + ": " + gene.getDescription();
		DefaultMutableTreeNode node = new DefaultMutableTreeNode(label);
		for (Gene arg : gene.getArgs()) {
			node.add(fillTree(arg));
		}
		return node;
	}

}
