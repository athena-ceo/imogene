/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.*;
import java.awt.event.*;
import java.util.*;

import javax.imageio.ImageIO;
import javax.swing.*;
import javax.vecmath.Quat4d;
import javax.vecmath.Vector4d;

import net.java.swingfx.waitwithstyle.InfiniteProgressPanel;

import java.awt.Dimension;

/**
 * @author Harley Davis
 * 
 */
public class ImoApp {

	private JFrame jFrame = null; // @jve:decl-index=0:visual-constraint="7,7"
	private JPanel jContentPane = null;
	private JMenuBar jJMenuBar = null;
	private JMenu fileMenu = null;
	private JMenu helpMenu = null;
	private JMenuItem exitMenuItem = null;
	private JMenuItem aboutMenuItem = null;
	private JDialog aboutDialog = null; // @jve:decl-index=0:visual-constraint="927,227"
	private JPanel aboutContentPane = null;
	private JLabel aboutVersionLabel = null;
	private JToolBar ToolBar = null;
	private JMenuItem newMenuItem = null;
	private JTextArea TextArea = null;
	private GuiEvolutionController _controller = null; // @jve:decl-index=0:
	private JDialog NewEvolutionDialog = null; // @jve:decl-index=0:visual-constraint="908,21"
	private JPanel jContentPane1 = null;
	private JLabel PopSizeLabel = null;
	private JTextField PopSizeTextField = null;
	private JButton OKButton = null;
	private JButton CancelButton = null;
	private ImagePanel imagePanel = null;
	private ArrayList<ImageViewer> _imageViewers = null; // @jve:decl-index=0:
	private JMenuItem nextGenMenuItem = null;
	private int _genIndex = 0;
	private InfiniteProgressPanel _ipp = null;
	private static final int DEFAULT_POP_SIZE = 9;

	/**
	 * This method initializes jFrame
	 * 
	 * @return javax.swing.JFrame
	 */
	public JFrame getJFrame() {
		if (jFrame == null) {
			jFrame = new JFrame();
			jFrame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
			jFrame.setJMenuBar(getJJMenuBar());
			jFrame.setSize(775, 750);
			jFrame.setContentPane(getJContentPane());
			jFrame.setTitle("Imogene");
			jFrame.setGlassPane(getInfiniteProgressPanel());
		}
		return jFrame;
	}

	public InfiniteProgressPanel getInfiniteProgressPanel() {
		if (_ipp == null) {
			_ipp = new InfiniteProgressPanel();
			_ipp.setText("Computing Your Beautiful Images...");
		}
		return _ipp;
	}

	/**
	 * This method initializes jContentPane
	 * 
	 * @return javax.swing.JPanel
	 */
	public JPanel getJContentPane() {
		if (jContentPane == null) {
			jContentPane = new JPanel();
			jContentPane.setLayout(new BorderLayout());
			jContentPane.add(getToolBar(), BorderLayout.NORTH);
			jContentPane.add(getTextArea(), BorderLayout.SOUTH);
			jContentPane.add(getImagePanel(), BorderLayout.CENTER);
		}
		return jContentPane;
	}

	/**
	 * This method initializes jJMenuBar
	 * 
	 * @return javax.swing.JMenuBar
	 */
	public JMenuBar getJJMenuBar() {
		if (jJMenuBar == null) {
			jJMenuBar = new JMenuBar();
			jJMenuBar.add(getFileMenu());
			jJMenuBar.add(getHelpMenu());
		}
		return jJMenuBar;
	}

	/**
	 * This method initializes jMenu
	 * 
	 * @return javax.swing.JMenu
	 */
	public JMenu getFileMenu() {
		if (fileMenu == null) {
			fileMenu = new JMenu();
			fileMenu.setText("Evolution");
			fileMenu.add(getNewMenuItem());
			fileMenu.add(getNextGenMenuItem());
			fileMenu.add(getExitMenuItem());
		}
		return fileMenu;
	}

	/**
	 * This method initializes jMenu
	 * 
	 * @return javax.swing.JMenu
	 */
	public JMenu getHelpMenu() {
		if (helpMenu == null) {
			helpMenu = new JMenu();
			helpMenu.setText("Help");
			helpMenu.add(getAboutMenuItem());
		}
		return helpMenu;
	}

	/**
	 * This method initializes jMenuItem
	 * 
	 * @return javax.swing.JMenuItem
	 */
	public JMenuItem getExitMenuItem() {
		if (exitMenuItem == null) {
			exitMenuItem = new JMenuItem();
			exitMenuItem.setText("Exit");
			exitMenuItem.addActionListener(new ActionListener() {
				public void actionPerformed(ActionEvent e) {
					System.exit(0);
				}
			});
		}
		return exitMenuItem;
	}

	/**
	 * This method initializes jMenuItem
	 * 
	 * @return javax.swing.JMenuItem
	 */
	public JMenuItem getAboutMenuItem() {
		if (aboutMenuItem == null) {
			aboutMenuItem = new JMenuItem();
			aboutMenuItem.setText("About");
			aboutMenuItem.addActionListener(new ActionListener() {
				public void actionPerformed(ActionEvent e) {
					JDialog aboutDialog = getAboutDialog();
					aboutDialog.pack();
					Point loc = getJFrame().getLocation();
					loc.translate(20, 20);
					aboutDialog.setLocation(loc);
					aboutDialog.setVisible(true);
				}
			});
		}
		return aboutMenuItem;
	}

	/**
	 * This method initializes aboutDialog
	 * 
	 * @return javax.swing.JDialog
	 */
	public JDialog getAboutDialog() {
		if (aboutDialog == null) {
			aboutDialog = new JDialog(getJFrame(), true);
			aboutDialog.setTitle("About");
			aboutDialog.setContentPane(getAboutContentPane());
		}
		return aboutDialog;
	}

	/**
	 * This method initializes aboutContentPane
	 * 
	 * @return javax.swing.JPanel
	 */
	public JPanel getAboutContentPane() {
		if (aboutContentPane == null) {
			aboutContentPane = new JPanel();
			aboutContentPane.setLayout(new BorderLayout());
			aboutContentPane.add(getAboutVersionLabel(), BorderLayout.CENTER);
		}
		return aboutContentPane;
	}

	/**
	 * This method initializes aboutVersionLabel
	 * 
	 * @return javax.swing.JLabel
	 */
	public JLabel getAboutVersionLabel() {
		if (aboutVersionLabel == null) {
			aboutVersionLabel = new JLabel();
			aboutVersionLabel.setText("Imogene v. 0.1");
			aboutVersionLabel.setHorizontalAlignment(SwingConstants.CENTER);
		}
		return aboutVersionLabel;
	}

	/**
	 * This method initializes ToolBar
	 * 
	 * @return javax.swing.JToolBar
	 */
	public JToolBar getToolBar() {
		if (ToolBar == null) {
			ToolBar = new JToolBar();
		}
		return ToolBar;
	}

	/**
	 * This method initializes newMenuItem
	 * 
	 * @return javax.swing.JMenuItem
	 */
	public JMenuItem getNewMenuItem() {
		if (newMenuItem == null) {
			newMenuItem = new JMenuItem();
			newMenuItem.setText("Start Over");
			newMenuItem.setAccelerator(KeyStroke.getKeyStroke(KeyEvent.VK_N,
					Event.CTRL_MASK, true));
			newMenuItem.addActionListener(new ActionListener() {
				public void actionPerformed(ActionEvent e) {
					startWaitPanel();
					_controller.newEvolution();
					nextGeneration();
					stopWaitPanel();
				}
			});
		}
		return newMenuItem;
	}

	/**
	 * This method initializes TextArea
	 * 
	 * @return javax.swing.JTextArea
	 */
	public JTextArea getTextArea() {
		if (TextArea == null) {
			TextArea = new JTextArea();
		}
		return TextArea;
	}

	/**
	 * This method initializes NewEvolutionDialog
	 * 
	 * @return javax.swing.JDialog
	 */
	public JDialog getNewEvolutionDialog() {
		if (NewEvolutionDialog == null) {
			NewEvolutionDialog = new JDialog();
			NewEvolutionDialog.setSize(new Dimension(194, 131));
			NewEvolutionDialog.setTitle("Evolution Parameters");
			NewEvolutionDialog.setContentPane(getJContentPane1());
		}
		return NewEvolutionDialog;
	}

	/**
	 * This method initializes jContentPane1
	 * 
	 * @return javax.swing.JPanel
	 */
	public JPanel getJContentPane1() {
		if (jContentPane1 == null) {
			PopSizeLabel = new JLabel();
			PopSizeLabel.setText("Population Size:");
			PopSizeLabel.setBounds(new Rectangle(6, 10, 93, 20));
			jContentPane1 = new JPanel();
			jContentPane1.setLayout(null);
			jContentPane1.add(PopSizeLabel, null);
			jContentPane1.add(getPopSizeTextField(), null);
			jContentPane1.add(getOKButton(), null);
			jContentPane1.add(getCancelButton(), null);
		}
		return jContentPane1;
	}

	/**
	 * This method initializes PopSizeTextField
	 * 
	 * @return javax.swing.JTextField
	 */
	public JTextField getPopSizeTextField() {
		if (PopSizeTextField == null) {
			PopSizeTextField = new JTextField();
			PopSizeTextField.setText("9");
			PopSizeTextField.setBounds(new Rectangle(107, 10, 57, 23));
		}
		return PopSizeTextField;
	}

	/**
	 * This method initializes OKButton
	 * 
	 * @return javax.swing.JButton
	 */
	public JButton getOKButton() {
		if (OKButton == null) {
			OKButton = new JButton();
			OKButton.setText("OK");
			OKButton.setBounds(new Rectangle(8, 46, 73, 31));
		}
		return OKButton;
	}

	/**
	 * This method initializes CancelButton
	 * 
	 * @return javax.swing.JButton
	 */
	public JButton getCancelButton() {
		if (CancelButton == null) {
			CancelButton = new JButton();
			CancelButton.setText("Cancel");
			CancelButton.setBounds(new Rectangle(90, 45, 78, 31));
		}
		return CancelButton;
	}

	/**
	 * This method initializes imagePanel
	 * 
	 * @return javax.swing.JPanel
	 */
	public JPanel getImagePanel() {
		if (imagePanel == null) {
			/**
			 * int popSize = _controller.getPopulationSize(); int rows =
			 * (int)Math.sqrt((double)popSize); int cols = popSize / rows;
			 * GridLayout gridLayout = new GridLayout(rows, cols);
			 */
			GridLayout gridLayout = new GridLayout(3, 3, 1, 1);
			imagePanel = new ImagePanel(this);
			imagePanel.setLayout(gridLayout);
			imagePanel.addComponentListener(new ComponentAdapter() {
				// This method is called after the component's size changes
				public void componentResized(ComponentEvent evt) {
					ImagePanel ip = (ImagePanel) evt.getSource();
					Dimension newSize = ip.getSize();
					ip.setSize(newSize);
				}
			});
		}
		return imagePanel;
	}

	/**
	 * @param imagePanel2
	 */
	public void initializeImageViewers(JPanel imagePanel) {
		if (_imageViewers == null) {
			int nViewers = _controller.getPopulationSize();
			_imageViewers = new ArrayList<ImageViewer>(nViewers);
			for (int i = 0; i < nViewers; i++) {
				ImageViewer iv = new ImageViewer(this);
				iv.addMouseListener(new ImageViewerMouseListener(this, iv));
				iv.setIndex(i);
				_imageViewers.add(iv);
				imagePanel.add(iv);
			}
		}
	}

	/**
	 * This method initializes nextGenMenuItem
	 * 
	 * @return javax.swing.JMenuItem
	 */
	public JMenuItem getNextGenMenuItem() {
		if (nextGenMenuItem == null) {
			nextGenMenuItem = new JMenuItem();
			nextGenMenuItem.setText("Next Generation");
			nextGenMenuItem.setAccelerator(KeyStroke.getKeyStroke(
					KeyEvent.VK_G, Event.CTRL_MASK, true));
			nextGenMenuItem
					.addActionListener(new java.awt.event.ActionListener() {
						public void actionPerformed(java.awt.event.ActionEvent e) {
							nextGeneration();
						}
					});
		}
		return nextGenMenuItem;
	}

	/**
	 * GUI side of starting a new generation.
	 */
	public void nextGeneration() {
		_controller.nextGeneration();
	}

	/**
	 * Launches this application
	 */
	public static void main(String[] args) {
		System.out.println(System.getProperty("user.dir"));
		System.out.println(System.getProperty("user.home"));
		System.out.print("Image formats: ");
		for (String fmt : ImageIO.getWriterFormatNames()) {
			System.out.print("  " + fmt);
		}
		System.out.println();
		Toolkit tk = Toolkit.getDefaultToolkit();
		tk.setDynamicLayout(false);
		// testQuats();
		SwingUtilities.invokeLater(new Runnable() {
			public void run() {
				ImoApp app = new ImoApp();
				GuiEvolutionController controller = new GuiEvolutionController(app);
				app.setController(controller);
				app.initializeImageViewers(app.getImagePanel());
				app.getJFrame().setVisible(true);
				app.startWaitPanel();
				app.getNextGenMenuItem().setEnabled(false);
				app.getNewMenuItem().setEnabled(false);
				StartEvolutionWorker worker = new StartEvolutionWorker(app, controller);
				worker.execute();
			}
		});
	}

	public static void testQuats() {
		System.out.println(System.getProperty("user.dir"));
		Quat4d q1 = new Quat4d(.1, .7, .1, 1.0);
		q1.w = .66;
		Vector4d v1 = new Vector4d(.1, .7, .1, 1.0);
		Quat4d q2 = new Quat4d(.5, .5, .5, .5);
		System.out.println("q1: " + q1);
		System.out.println("q1 bis: " + q1.w + " " + q1.x + " " + q1.y + " "
				+ q1.z);
		System.out.println("v1: " + v1);
		System.out.println("v1 bis: " + v1.w + " " + v1.x + " " + v1.y + " "
				+ v1.z);
		System.out.println("q2: " + q2);
		q1.conjugate(q2);
		System.out.println("q1 conj q2: " + q1);
		q1.set(.1, .1, .1, .1);
		System.out.println("New q1: " + q1);
		q1.interpolate(q2, .5);
		System.out.println("q1 interp q2: " + q1);
		System.out.println("sin -pi*2 = " + Math.sin(-(Math.PI * 2.0)));
		System.out.println("sin -pi = " + Math.sin(-Math.PI));
		System.out.println("sin -pi/2 = " + Math.sin(-(Math.PI / 2.0)));
		System.out.println("sin -1.0 = " + Math.sin(-1.0));
		System.out.println("sin 1.0 = " + Math.sin(1.0));
		System.out.println("sin pi / 2 = " + Math.sin(Math.PI / 2.0));
		System.out.println("sin pi = " + Math.sin(Math.PI));
		System.out.println("sin pi*2 = " + Math.sin(Math.PI * 2.0));

	}

	/**
	 * Set the text area to a status message.
	 * 
	 * @param status
	 */
	public void setStatus(String status) {
		getTextArea().setText(status);
	}

	/**
	 * @param controller
	 *            the controller to set
	 */
	public void setController(GuiEvolutionController controller) {
		_controller = controller;
	}

	/**
	 * @return the controller
	 */
	public GuiEvolutionController getController() {
		return _controller;
	}

	/**
	 * Update the image viewers in the image panel.
	 * 
	 * @param nViewers
	 *            - how many to make.
	 */
	public void updateImageViewers() {
		startWaitPanel();
		ComputeAllImagesWorker worker = new ComputeAllImagesWorker(this, _controller, getGenIndex());
		worker.execute();
	}

	public void startWaitPanel() {
		InfiniteProgressPanel glasspane = getInfiniteProgressPanel();
		glasspane.setVisible(true);
		glasspane.start();
	}

	public void stopWaitPanel() {
		InfiniteProgressPanel glasspane = getInfiniteProgressPanel();
		glasspane.stop();
		glasspane.setVisible(false);
	}

	/**
	 * @param genIndex
	 *            the genIndex to set
	 */
	public void setGenIndex(int genIndex) {
		_genIndex = genIndex;
	}

	/**
	 * @return the genIndex
	 */
	public int getGenIndex() {
		return _genIndex;
	}

	/**
	 * @param indIndex
	 * @return
	 */
	public ImageViewer getImageViewer(int indIndex) {
		return _imageViewers.get(indIndex);
	}
	
	public int getDefaultPopSize() {
		return DEFAULT_POP_SIZE;
	}

}
